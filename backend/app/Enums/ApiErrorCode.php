<?php

namespace App\Enums;

enum ApiErrorCode: string
{
    case Validation = 'validation_error';
    case AuthenticationRequired = 'authentication_required';
    case Forbidden = 'forbidden';
    case NotFound = 'not_found';
    case Conflict = 'conflict';
    case RateLimited = 'rate_limited';
    case AssistantUnavailable = 'assistant_unavailable';
    case Internal = 'internal_error';
}
