<?php

namespace App\Http\Controllers\Api;

use App\Contracts\AssistantProvider;
use App\Enums\ApiErrorCode;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\FoodOrder;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\StoreHour;
use App\Models\StoreSetting;
use App\Support\FoodieSerializer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class AssistantController extends Controller
{
    public function __construct(
        private readonly AssistantProvider $provider,
        private readonly FoodieSerializer $serializer,
    ) {}

    public function customerChat(Request $request): JsonResponse
    {
        return $this->chat($request, UserRole::Customer);
    }

    public function managerChat(Request $request): JsonResponse
    {
        return $this->chat($request, UserRole::Manager);
    }

    private function chat(Request $request, UserRole $role): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:2000'],
            'conversation_id' => ['nullable', 'uuid'],
        ]);
        if (! $this->provider->isConfigured()) {
            return $this->unavailable();
        }

        try {
            $context = $role === UserRole::Customer
                ? $this->customerContext($request)
                : $this->managerContext();
            $result = $this->provider->respond($role, $validated['message'], $context);
            if (trim($result['answer']) === '') {
                return $this->unavailable();
            }

            return response()->json([
                'enabled' => true,
                'answer' => $result['answer'],
                'suggestions' => array_values(array_slice($result['suggestions'], 0, 5)),
                'conversation_id' => $validated['conversation_id'] ?? (string) Str::uuid(),
                'pending_action' => null,
            ]);
        } catch (Throwable $exception) {
            Log::warning('Assistant provider request failed', [
                'role' => $role->value,
                'exception' => $exception::class,
                'user_id' => $request->user()->getAuthIdentifier(),
            ]);

            return $this->unavailable();
        }
    }

    private function unavailable(): JsonResponse
    {
        return response()->json([
            'enabled' => false,
            'error' => [
                'code' => ApiErrorCode::AssistantUnavailable->value,
                'message' => 'The assistant is not configured or is temporarily unavailable.',
            ],
        ], 503);
    }

    /**
     * @return array<string, mixed>
     */
    private function customerContext(Request $request): array
    {
        return [
            'menu' => MenuItem::query()->with('category')
                ->where('is_published', true)
                ->get()
                ->map(fn (MenuItem $meal): array => $this->serializer->meal($meal))
                ->all(),
            'hours' => StoreHour::query()->get(['day', 'open', 'close', 'closed'])->toArray(),
            'store' => StoreSetting::query()->first()?->only([
                'is_open', 'accepts_orders', 'pause_reason', 'estimated_delivery_minutes',
            ]),
            'orders' => $request->user()->orders()
                ->with('items')
                ->latest()
                ->limit(20)
                ->get()
                ->map(fn (FoodOrder $order): array => [
                    'order_number' => $order->order_number,
                    'status' => $order->status->value,
                    'items' => $order->items->map(fn ($item): array => [
                        'meal_name' => $item->meal_name,
                        'quantity' => $item->quantity,
                    ])->all(),
                    'estimated_delivery_minutes' => $order->estimated_delivery_minutes,
                    'created_at' => $order->created_at?->toIso8601String(),
                ])
                ->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function managerContext(): array
    {
        return [
            'store' => StoreSetting::query()->first()?->toArray(),
            'hours' => StoreHour::query()->get()->toArray(),
            'categories' => MenuCategory::query()->withCount('items')->get()
                ->map(fn (MenuCategory $category): array => [
                    'name' => $category->name,
                    'item_count' => $category->items_count,
                ])
                ->all(),
            'menu' => MenuItem::query()->with('category')->get()
                ->map(fn (MenuItem $meal): array => [
                    'name' => $meal->name,
                    'category' => $meal->category?->name,
                    'price' => $meal->price,
                    'stock' => $meal->stock,
                    'published' => $meal->is_published,
                ])
                ->all(),
            'orders' => FoodOrder::query()
                ->with('items')
                ->latest()
                ->limit(50)
                ->get()
                ->map(fn (FoodOrder $order): array => [
                    'order_number' => $order->order_number,
                    'status' => $order->status->value,
                    'items' => $order->items->map(fn ($item): array => [
                        'meal_name' => $item->meal_name,
                        'quantity' => $item->quantity,
                    ])->all(),
                    'total' => $order->total,
                    'created_at' => $order->created_at?->toIso8601String(),
                ])
                ->all(),
        ];
    }
}
