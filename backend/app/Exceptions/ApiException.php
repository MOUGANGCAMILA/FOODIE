<?php

namespace App\Exceptions;

use App\Enums\ApiErrorCode;
use RuntimeException;

class ApiException extends RuntimeException
{
    public function __construct(
        public readonly ApiErrorCode $errorCode,
        string $message,
        public readonly int $httpStatus,
        public readonly ?array $details = null,
    ) {
        parent::__construct($message);
    }
}
