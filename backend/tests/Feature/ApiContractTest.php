<?php

namespace Tests\Feature;

use App\Enums\ApiErrorCode;
use App\Enums\UserRole;
use App\Models\User;
use Tests\TestCase;

class ApiContractTest extends TestCase
{
    public function test_health_endpoint_reports_database_status(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('services.database', 'ok');
    }

    public function test_unauthenticated_customer_route_uses_standard_error_envelope(): void
    {
        $this->getJson('/api/customer/addresses')
            ->assertUnauthorized()
            ->assertJsonPath('error.code', ApiErrorCode::AuthenticationRequired->value)
            ->assertJsonStructure(['error' => ['code', 'message']]);
    }

    public function test_invalid_request_data_uses_typed_validation_error(): void
    {
        $this->postJson('/api/customer/register', [])
            ->assertUnprocessable()
            ->assertJsonPath('error.code', ApiErrorCode::Validation->value)
            ->assertJsonStructure(['error' => ['code', 'message', 'details']]);

        $this->getJson('/api/menu/items?sort=unsupported')
            ->assertUnprocessable()
            ->assertJsonPath('error.code', ApiErrorCode::Validation->value);
    }

    public function test_customer_and_manager_roles_cannot_cross_portal_boundaries(): void
    {
        $manager = new User;
        $manager->setAttribute('role', UserRole::Manager);
        $this->actingAs($manager, 'sanctum')
            ->getJson('/api/customer/addresses')
            ->assertForbidden()
            ->assertJsonPath('error.code', ApiErrorCode::Forbidden->value);

        auth()->forgetGuards();
        $customer = new User;
        $customer->setAttribute('role', UserRole::Customer);
        $this->actingAs($customer, 'sanctum')
            ->getJson('/api/manager/dashboard')
            ->assertForbidden()
            ->assertJsonPath('error.code', ApiErrorCode::Forbidden->value);
    }

    public function test_assistant_endpoints_fail_closed_when_provider_is_not_configured(): void
    {
        $customer = new User;
        $customer->setAttribute('role', UserRole::Customer);
        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/customer/assistant/chat', ['message' => 'What is on the menu?'])
            ->assertStatus(503)
            ->assertJsonPath('enabled', false)
            ->assertJsonPath('error.code', ApiErrorCode::AssistantUnavailable->value);

        auth()->forgetGuards();
        $manager = new User;
        $manager->setAttribute('role', UserRole::Manager);
        $this->actingAs($manager, 'sanctum')
            ->postJson('/api/manager/assistant/chat', ['message' => 'Summarize service'])
            ->assertStatus(503)
            ->assertJsonPath('enabled', false)
            ->assertJsonPath('error.code', ApiErrorCode::AssistantUnavailable->value)
            ->assertJsonMissingPath('answer');
    }

    public function test_unknown_api_route_uses_standard_not_found_envelope(): void
    {
        $this->getJson('/api/missing-resource')
            ->assertNotFound()
            ->assertJsonPath('error.code', ApiErrorCode::NotFound->value);
    }

    public function test_openapi_endpoint_publishes_a_bearer_auth_contract(): void
    {
        $this->getJson('/api/openapi.json')
            ->assertOk()
            ->assertJsonPath('openapi', '3.1.0')
            ->assertJsonPath('components.securitySchemes.sanctumBearer.scheme', 'bearer')
            ->assertJsonPath('paths./api/orders.post.summary', 'Place a cash-on-delivery order')
            ->assertJsonPath('paths./api/customer/forgot-password.post.summary', 'Send a customer password reset link')
            ->assertJsonPath('paths./api/customer/forgot-password.post.security', [])
            ->assertJsonPath('paths./api/customer/reset-password.post.requestBody.content.application/json.schema.$ref', '#/components/schemas/PasswordReset')
            ->assertJsonPath('paths./api/manager/forgot-password.post.security', [])
            ->assertJsonPath('paths./api/manager/reset-password.post.summary', 'Reset a manager password');
    }

    public function test_local_frontend_origin_is_allowed_without_cookie_credentials(): void
    {
        $this->getJson('/api/health', ['Origin' => 'http://localhost:3000'])
            ->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000')
            ->assertHeaderMissing('Access-Control-Allow-Credentials');
    }

    public function test_registration_is_rate_limited_with_a_typed_error(): void
    {
        for ($attempt = 0; $attempt < 3; $attempt++) {
            $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.77'])
                ->postJson('/api/customer/register', [])
                ->assertUnprocessable();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.77'])
            ->postJson('/api/customer/register', [])
            ->assertTooManyRequests()
            ->assertJsonPath('error.code', ApiErrorCode::RateLimited->value);
    }
}
