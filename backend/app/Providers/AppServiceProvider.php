<?php

namespace App\Providers;

use App\Contracts\AssistantProvider;
use App\Enums\UserRole;
use App\Models\User;
use App\Services\Assistant\ConfiguredAssistantProvider;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\ServiceProvider;
use LogicException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(
            AssistantProvider::class,
            fn (): ConfiguredAssistantProvider => new ConfiguredAssistantProvider(
                config('services.foodie_assistant', []),
            ),
        );
    }

    public function boot(): void
    {
        ResetPassword::createUrlUsing(function (User $user, string $token): string {
            $path = $user->role === UserRole::Manager
                ? '/manager/reset-password'
                : '/account/reset-password';

            return rtrim((string) config('services.foodie.frontend_url'), '/').$path.'?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]);
        });

        $deliveryFee = config('services.foodie.delivery_fee');
        if (! is_numeric($deliveryFee) || (float) $deliveryFee < 0) {
            throw new LogicException('FOODIE_DELIVERY_FEE must be a non-negative number.');
        }

        $assistantProvider = new ConfiguredAssistantProvider(config('services.foodie_assistant', []));
        if (! $assistantProvider->isConfigured()) {
            Log::warning('FOODIE assistant settings are incomplete; assistants remain disabled.');
        }
    }
}
