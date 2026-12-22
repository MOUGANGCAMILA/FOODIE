<?php

namespace App\Contracts;

use App\Enums\UserRole;

interface AssistantProvider
{
    /**
     * The context must contain only information authorized for the specified role.
     *
     * @param  array<string, mixed>  $context
     * @return array{answer: string, suggestions: list<string>, pending_action: ?string}
     */
    public function respond(UserRole $role, string $message, array $context): array;

    public function isConfigured(): bool;
}
