<?php

namespace App\Services\Assistant;

use App\Contracts\AssistantProvider;
use App\Enums\UserRole;
use LogicException;

class UnavailableAssistantProvider implements AssistantProvider
{
    public function respond(UserRole $role, string $message, array $context): array
    {
        throw new LogicException('No server-side AI assistant provider is configured.');
    }

    public function isConfigured(): bool
    {
        return false;
    }
}
