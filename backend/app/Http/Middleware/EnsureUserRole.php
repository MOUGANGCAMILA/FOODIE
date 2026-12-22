<?php

namespace App\Http\Middleware;

use App\Enums\ApiErrorCode;
use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserRole
{
    public function handle(Request $request, Closure $next, string $role): Response
    {
        $userRole = $request->user()?->role;
        $expected = UserRole::tryFrom($role);

        if ($expected === null || $userRole !== $expected) {
            return response()->json([
                'error' => [
                    'code' => ApiErrorCode::Forbidden->value,
                    'message' => 'You are not authorized to access this resource.',
                ],
            ], 403);
        }

        return $next($request);
    }
}
