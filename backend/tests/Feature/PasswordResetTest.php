<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_reset_request_is_private_and_reset_link_returns_to_customer_portal(): void
    {
        Notification::fake();
        $customer = User::factory()->create([
            'email' => 'customer@example.test',
            'role' => UserRole::Customer,
        ]);

        $this->postJson('/api/customer/forgot-password', ['email' => $customer->email])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'If an account exists for that email, a password reset link will be sent.',
            );

        Notification::assertSentTo($customer, ResetPassword::class);
        $notification = Notification::sent($customer, ResetPassword::class)->first();
        $this->assertNotNull($notification);
        $this->assertStringContainsString(
            '/account/reset-password?',
            $notification->toMail($customer)->actionUrl,
        );

        $customer->createToken('before-reset');
        $this->postJson('/api/customer/reset-password', [
            'email' => $customer->email,
            'token' => $notification->token,
            'password' => 'new-customer-password-123',
            'password_confirmation' => 'new-customer-password-123',
        ])->assertOk();

        $this->assertTrue(Hash::check('new-customer-password-123', $customer->refresh()->password));
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_manager_reset_is_role_scoped_and_unknown_accounts_receive_the_same_response(): void
    {
        Notification::fake();
        $manager = User::factory()->create([
            'email' => 'manager@example.test',
            'role' => UserRole::Manager,
        ]);

        $this->postJson('/api/manager/forgot-password', ['email' => $manager->email])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'If an account exists for that email, a password reset link will be sent.',
            );

        $notification = Notification::sent($manager, ResetPassword::class)->first();
        $this->assertNotNull($notification);
        $this->assertStringContainsString(
            '/manager/reset-password?',
            $notification->toMail($manager)->actionUrl,
        );

        $this->postJson('/api/manager/forgot-password', ['email' => 'missing@example.test'])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'If an account exists for that email, a password reset link will be sent.',
            );
        $this->assertSame(1, Notification::sent($manager, ResetPassword::class)->count());

        $customer = User::factory()->create([
            'email' => 'other-customer@example.test',
            'role' => UserRole::Customer,
        ]);
        $this->postJson('/api/manager/forgot-password', ['email' => $customer->email])
            ->assertOk();
        Notification::assertNotSentTo($customer, ResetPassword::class);

        $this->postJson('/api/manager/reset-password', [
            'email' => $customer->email,
            'token' => $notification->token,
            'password' => 'new-manager-password-123',
            'password_confirmation' => 'new-manager-password-123',
        ])->assertUnprocessable();
    }
}
