<?php

namespace App\Support;

use App\Enums\ApiErrorCode;
use App\Exceptions\ApiException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class ApiExceptionRenderer
{
    public function render(Throwable $exception): JsonResponse
    {
        [$code, $message, $status, $details] = match (true) {
            $exception instanceof ApiException => [
                $exception->errorCode,
                $exception->getMessage(),
                $exception->httpStatus,
                $exception->details,
            ],
            $exception instanceof ValidationException => [
                ApiErrorCode::Validation,
                'The submitted data is invalid.',
                422,
                $exception->errors(),
            ],
            $exception instanceof AuthenticationException => [
                ApiErrorCode::AuthenticationRequired,
                'Authentication is required.',
                401,
                null,
            ],
            $exception instanceof AuthorizationException => [
                ApiErrorCode::Forbidden,
                'You are not authorized to perform this action.',
                403,
                null,
            ],
            $exception instanceof ThrottleRequestsException => [
                ApiErrorCode::RateLimited,
                'Too many requests. Please try again later.',
                429,
                null,
            ],
            $exception instanceof ModelNotFoundException => [
                ApiErrorCode::NotFound,
                'The requested resource was not found.',
                404,
                null,
            ],
            $exception instanceof HttpExceptionInterface => $this->httpException($exception),
            default => [
                ApiErrorCode::Internal,
                'An unexpected error occurred.',
                500,
                null,
            ],
        };

        $error = ['code' => $code->value, 'message' => $message];
        if ($details !== null) {
            $error['details'] = $details;
        }

        return response()->json(['error' => $error], $status);
    }

    /**
     * @return array{ApiErrorCode, string, int, ?array}
     */
    private function httpException(HttpExceptionInterface $exception): array
    {
        return match ($exception->getStatusCode()) {
            401 => [ApiErrorCode::AuthenticationRequired, 'Authentication is required.', 401, null],
            403 => [ApiErrorCode::Forbidden, 'You are not authorized to perform this action.', 403, null],
            404 => [ApiErrorCode::NotFound, 'The requested resource was not found.', 404, null],
            409 => [ApiErrorCode::Conflict, 'The requested operation conflicts with current state.', 409, null],
            429 => [ApiErrorCode::RateLimited, 'Too many requests. Please try again later.', 429, null],
            default => [ApiErrorCode::Internal, 'The request could not be completed.', $exception->getStatusCode(), null],
        };
    }
}
