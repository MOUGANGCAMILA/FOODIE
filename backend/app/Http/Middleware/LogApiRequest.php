<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class LogApiRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        $requestId = (string) Str::uuid();
        $startedAt = hrtime(true);
        $response = null;
        $exceptionClass = null;

        try {
            $response = $next($request);

            return $response;
        } catch (Throwable $exception) {
            $exceptionClass = $exception::class;
            $response = app(ExceptionHandler::class)->render($request, $exception);
            if ($response->getStatusCode() >= 500) {
                report($exception);
            }

            return $response;
        } finally {
            $status = $response?->getStatusCode() ?? 500;
            $context = [
                'event' => 'api.request',
                'request_id' => $requestId,
                'method' => $request->method(),
                'path' => $request->path(),
                'status' => $status,
                'duration_ms' => round((hrtime(true) - $startedAt) / 1_000_000, 2),
                'user_id' => $request->user()?->getAuthIdentifier(),
                'user_role' => $request->user()?->role?->value,
            ];

            if ($exceptionClass !== null) {
                $context['exception'] = $exceptionClass;
            }

            Log::info('API request', $context);

            if ($response !== null) {
                $response->headers->set('X-Request-Id', $requestId);
            }
        }
    }
}
