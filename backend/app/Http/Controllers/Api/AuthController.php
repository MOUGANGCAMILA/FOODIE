<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApiErrorCode;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Exceptions\ApiException;
use App\Support\FoodieSerializer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private readonly FoodieSerializer $serializer) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:12', 'max:255'],
            'phone' => ['required', 'string', 'max:40'],
        ]);

        [$customer, $token] = DB::transaction(function () use ($validated): array {
            $customer = User::query()->create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'phone' => $validated['phone'],
                'role' => UserRole::Customer,
            ]);

            return [$customer, $customer->createToken('foodie-customer')->plainTextToken];
        });

        return response()->json([
            'customer' => $this->serializer->user($customer),
            'token' => $token,
        ], 201);
    }

    public function customerLogin(Request $request): JsonResponse
    {
        return $this->login($request, UserRole::Customer);
    }

    public function managerLogin(Request $request): JsonResponse
    {
        return $this->login($request, UserRole::Manager);
    }

    public function sendCustomerPasswordResetLink(Request $request): JsonResponse
    {
        return $this->sendPasswordResetLink($request, UserRole::Customer);
    }

    public function sendManagerPasswordResetLink(Request $request): JsonResponse
    {
        return $this->sendPasswordResetLink($request, UserRole::Manager);
    }

    public function resetCustomerPassword(Request $request): JsonResponse
    {
        return $this->resetPassword($request, UserRole::Customer);
    }

    public function resetManagerPassword(Request $request): JsonResponse
    {
        return $this->resetPassword($request, UserRole::Manager);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token !== null && method_exists($token, 'delete')) {
            $token->delete();
        }

        return response()->json(['message' => 'Signed out.']);
    }

    public function customerProfile(Request $request): JsonResponse
    {
        return response()->json(['customer' => $this->serializer->user($request->user())]);
    }

    public function managerProfile(Request $request): JsonResponse
    {
        return response()->json(['manager' => $this->serializer->user($request->user(), true)]);
    }

    private function login(Request $request, UserRole $role): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
        ]);

        $user = User::query()->where('email', $validated['email'])->first();

        if ($user === null || $user->role !== $role || ! Hash::check($validated['password'], $user->password)) {
            throw new ApiException(ApiErrorCode::AuthenticationRequired, 'The supplied credentials are invalid.', 401);
        }

        $token = $user->createToken($role === UserRole::Manager ? 'foodie-manager' : 'foodie-customer')->plainTextToken;

        return response()->json([
            $role === UserRole::Manager ? 'manager' : 'customer' => $this->serializer->user($user, $role === UserRole::Manager),
            'token' => $token,
        ]);
    }

    private function sendPasswordResetLink(Request $request, UserRole $role): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
        ]);
        $user = User::query()
            ->where('email', $validated['email'])
            ->where('role', $role->value)
            ->first();

        if ($user !== null) {
            Password::broker()->sendResetLink(['email' => $user->getEmailForPasswordReset()]);
        }

        return response()->json([
            'message' => 'If an account exists for that email, a password reset link will be sent.',
        ]);
    }

    private function resetPassword(Request $request, UserRole $role): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:12', 'max:255', 'confirmed'],
        ]);
        $account = User::query()
            ->where('email', $validated['email'])
            ->where('role', $role->value)
            ->exists();

        if (! $account) {
            throw ValidationException::withMessages([
                'email' => ['This password reset link is invalid or has expired.'],
            ]);
        }

        $roleMatched = true;
        $status = Password::broker()->reset($validated, function (User $user, string $password) use ($role, &$roleMatched): void {
            if ($user->role !== $role) {
                $roleMatched = false;

                return;
            }

            $user->forceFill([
                'password' => Hash::make($password),
                'remember_token' => Str::random(60),
            ])->save();
            $user->tokens()->delete();
            event(new PasswordReset($user));
        });

        if ($status !== Password::PASSWORD_RESET || ! $roleMatched) {
            throw ValidationException::withMessages([
                'email' => ['This password reset link is invalid or has expired.'],
            ]);
        }

        return response()->json(['message' => 'Your password has been reset.']);
    }
}
