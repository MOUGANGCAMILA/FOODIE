<?php

namespace App\Contracts;

interface PaymentProvider
{
    /**
     * Creates a provider-hosted checkout session. Card details must never pass through FOODIE.
     *
     * @return array{checkout_url: string, reference: string}
     */
    public function createHostedCheckout(int $orderId, int $amountInCents, string $currency): array;

    public function isConfigured(): bool;
}
