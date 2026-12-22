<?php

namespace Tests\Unit;

use App\Enums\UserRole;
use App\Services\Assistant\ConfiguredAssistantProvider;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class ConfiguredAssistantProviderTest extends TestCase
{
    public function test_provider_is_disabled_without_complete_server_settings(): void
    {
        $provider = new ConfiguredAssistantProvider([
            'provider' => null,
            'model' => null,
            'base_url' => null,
            'api_key' => null,
        ]);

        $this->assertFalse($provider->isConfigured());
        $this->expectException(RuntimeException::class);
        $provider->respond(UserRole::Customer, 'What is available?', []);
    }

    public function test_provider_uses_only_the_supplied_role_context_and_returns_advisory_text(): void
    {
        Http::fake([
            '*' => Http::response([
                'choices' => [
                    ['message' => ['content' => 'The Garden Pasta Bowl is available.']],
                ],
            ]),
        ]);

        $provider = new ConfiguredAssistantProvider([
            'provider' => 'openai-compatible',
            'model' => 'test-model',
            'base_url' => 'https://ai.example.invalid/v1',
            'api_key' => 'test-only',
        ]);
        $result = $provider->respond(
            UserRole::Customer,
            'Which vegetarian dishes can I order?',
            ['menu' => [['name' => 'Garden Pasta Bowl']]],
        );

        $this->assertSame('The Garden Pasta Bowl is available.', $result['answer']);
        $this->assertSame([], $result['suggestions']);
        $this->assertNull($result['pending_action']);
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://ai.example.invalid/v1/chat/completions'
            && $request['messages'][0]['role'] === 'system'
            && str_contains($request['messages'][0]['content'], 'FOODIE Concierge')
            && str_contains($request['messages'][1]['content'], 'Garden Pasta Bowl')
            && ! str_contains($request['messages'][1]['content'], 'manager')
        );
    }
}
