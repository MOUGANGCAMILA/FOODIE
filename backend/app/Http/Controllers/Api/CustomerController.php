<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApiErrorCode;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\DeliveryAddress;
use App\Models\FoodOrder;
use App\Models\MenuItem;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\StoreSetting;
use App\Exceptions\ApiException;
use App\Support\FoodieSerializer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    public function __construct(private readonly FoodieSerializer $serializer) {}

    public function addresses(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $request->user()->addresses()
                ->latest()
                ->get()
                ->map(fn (DeliveryAddress $address): array => $this->serializer->address($address))
                ->all(),
        ]);
    }

    public function saveAddress(Request $request): JsonResponse
    {
        $validated = $request->validate($this->addressRules());
        $validated['city'] = $validated['city'] ?? '';
        $address = $request->user()->addresses()->create($validated);

        return response()->json(['data' => $this->serializer->address($address)], 201);
    }

    public function updateAddress(Request $request, int $id): JsonResponse
    {
        $address = $request->user()->addresses()->whereKey($id)->firstOrFail();
        $address->update($request->validate([
            'label' => ['sometimes', 'required', 'string', 'max:80'],
            'address' => ['sometimes', 'required', 'string', 'max:500'],
            'city' => ['sometimes', 'required', 'string', 'max:120'],
            'phone' => ['sometimes', 'required', 'string', 'max:40'],
            'delivery_notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]));

        return response()->json(['data' => $this->serializer->address($address->refresh())]);
    }

    public function deleteAddress(Request $request, int $id): JsonResponse
    {
        $request->user()->addresses()->whereKey($id)->firstOrFail()->delete();

        return response()->json(['message' => 'Address deleted.']);
    }

    public function placeOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.meal_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
            'address_id' => ['required', 'integer'],
            'payment_method' => ['required', 'in:cash_on_delivery'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $address = $request->user()->addresses()->whereKey($validated['address_id'])->first();
        if ($address === null) {
            throw new ApiException(ApiErrorCode::NotFound, 'The delivery address was not found.', 404);
        }

        $order = DB::transaction(function () use ($validated, $request, $address): FoodOrder {
            $settings = StoreSetting::query()->lockForUpdate()->first();
            if ($settings === null || ! $settings->is_open || ! $settings->accepts_orders || ! app(PublicCatalogController::class)->isCurrentlyOpen()) {
                throw new ApiException(ApiErrorCode::Conflict, 'The restaurant is not currently accepting orders.', 409);
            }

            $quantities = collect($validated['items'])
                ->mapWithKeys(fn (array $item): array => [(int) $item['meal_id'] => (int) $item['quantity']]);
            $meals = MenuItem::query()
                ->with('category')
                ->whereIn('id', $quantities->keys())
                ->lockForUpdate()
                ->get()
                ->keyBy(fn (MenuItem $meal): int => (int) $meal->getKey());

            if ($meals->count() !== $quantities->count()) {
                throw new ApiException(ApiErrorCode::Conflict, 'One or more selected meals are unavailable.', 409);
            }

            $subtotalCents = 0;
            foreach ($quantities as $mealId => $quantity) {
                $meal = $meals->get((int) $mealId);
                if (! $meal->is_published || $meal->stock < $quantity) {
                    throw new ApiException(ApiErrorCode::Conflict, 'A selected meal is unavailable or has insufficient stock.', 409);
                }

                $subtotalCents += (int) round(((float) $meal->price) * 100) * $quantity;
            }

            $deliveryFeeCents = (int) round((float) config('services.foodie.delivery_fee', 4) * 100);
            $order = FoodOrder::query()->create([
                'order_number' => 'FO-'.strtoupper(Str::random(10)),
                'customer_id' => $request->user()->getKey(),
                'address_id' => $address->getKey(),
                'delivery_address_snapshot' => [
                    'id' => (string) $address->getKey(),
                    'label' => $address->label,
                    'address' => $address->address,
                    'city' => $address->city,
                    'phone' => $address->phone,
                    'delivery_notes' => $address->delivery_notes,
                ],
                'status' => OrderStatus::Confirmed,
                'payment_method' => 'cash_on_delivery',
                'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                'delivery_fee' => number_format($deliveryFeeCents / 100, 2, '.', ''),
                'total' => number_format(($subtotalCents + $deliveryFeeCents) / 100, 2, '.', ''),
                'notes' => $validated['notes'] ?? null,
                'estimated_delivery_minutes' => $settings->estimated_delivery_minutes,
            ]);
            foreach ($quantities as $mealId => $quantity) {
                $meal = $meals->get((int) $mealId);
                $lineCents = (int) round(((float) $meal->price) * 100) * $quantity;
                OrderItem::query()->create([
                    'order_id' => $order->getKey(),
                    'menu_item_id' => $meal->getKey(),
                    'meal_name' => $meal->name,
                    'image_path' => $meal->image_path,
                    'quantity' => $quantity,
                    'unit_price' => number_format(((int) round((float) $meal->price * 100)) / 100, 2, '.', ''),
                    'line_total' => number_format($lineCents / 100, 2, '.', ''),
                ]);
                $meal->decrement('stock', $quantity);
            }

            OrderStatusHistory::query()->create([
                'order_id' => $order->getKey(),
                'status' => OrderStatus::Confirmed,
                'note' => 'Order placed.',
                'created_at' => now(),
            ]);

            return $order->fresh(['customer', 'address', 'items']);
        });

        return response()->json([
            'order' => $this->serializer->order($order),
            'totals' => [
                'subtotal' => (float) $order->subtotal,
                'delivery_fee' => (float) $order->delivery_fee,
                'total' => (float) $order->total,
                'currency' => config('app.currency', 'USD'),
            ],
        ], 201);
    }

    public function orders(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $page = $request->user()->orders()
            ->with(['customer', 'address', 'items'])
            ->latest()
            ->paginate((int) ($filters['per_page'] ?? 20));

        return response()->json([
            'data' => $page->getCollection()
                ->map(fn (FoodOrder $order): array => $this->serializer->order($order))
                ->all(),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function order(Request $request, int $id): JsonResponse
    {
        $order = $request->user()->orders()
            ->with(['customer', 'address', 'items', 'timeline'])
            ->whereKey($id)
            ->firstOrFail();

        return response()->json([
            'data' => $this->serializer->order($order),
            'timeline' => $order->timeline->map(fn (OrderStatusHistory $entry): array => [
                'status' => $entry->status->value,
                'note' => $entry->note,
                'created_at' => $entry->created_at?->toIso8601String(),
            ])->all(),
        ]);
    }

    /**
     * @return array<string, array<int, string>>
     */
    private function addressRules(): array
    {
        return [
            'label' => ['required', 'string', 'max:80'],
            'address' => ['required', 'string', 'max:500'],
            'city' => ['sometimes', 'nullable', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:40'],
            'delivery_notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
