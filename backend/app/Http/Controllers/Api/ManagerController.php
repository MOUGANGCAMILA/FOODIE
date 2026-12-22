<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApiErrorCode;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\FoodOrder;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\StoreHour;
use App\Models\StoreSetting;
use App\Exceptions\ApiException;
use App\Support\FoodieSerializer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class ManagerController extends Controller
{
    private const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    public function __construct(private readonly FoodieSerializer $serializer) {}

    public function dashboard(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_range' => ['sometimes', 'in:today,7d,30d'],
        ]);
        $today = now()->startOfDay();
        $rangeDays = match ($filters['date_range'] ?? 'today') {
            '7d' => 7,
            '30d' => 30,
            default => 1,
        };
        $rangeStart = $today->copy()->subDays($rangeDays - 1);
        $rangeEnd = now();
        $previousStart = $rangeStart->copy()->subDays($rangeDays);
        $previousEnd = $rangeStart->copy()->subSecond();
        $ordersInRange = FoodOrder::query()->whereBetween('created_at', [$rangeStart, $rangeEnd]);
        $salesInRangeCents = (int) round((float) (clone $ordersInRange)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->sum('total') * 100);
        $salesPreviousRangeCents = (int) round((float) FoodOrder::query()
            ->whereBetween('created_at', [$previousStart, $previousEnd])
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->sum('total') * 100);
        $ordersToday = FoodOrder::query()->whereDate('created_at', $today->toDateString());
        $salesTodayCents = (int) round((float) (clone $ordersToday)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->sum('total') * 100);

        $recent = FoodOrder::query()
            ->with(['customer', 'address', 'items'])
            ->where('created_at', '>=', $rangeStart)
            ->latest()
            ->limit(10)
            ->get();

        $deliveredIds = OrderStatusHistory::query()
            ->where('status', OrderStatus::Delivered->value)
            ->whereBetween('created_at', [$rangeStart, $rangeEnd])
            ->pluck('order_id');
        $deliveryMinutes = collect();
        foreach (FoodOrder::query()->whereIn('id', $deliveredIds)->get(['id', 'created_at']) as $order) {
            $deliveredAt = OrderStatusHistory::query()
                ->where('order_id', $order->getKey())
                ->where('status', OrderStatus::Delivered->value)
                ->orderByDesc('created_at')
                ->value('created_at');
            if ($deliveredAt !== null) {
                $deliveryMinutes->push(Carbon::parse($deliveredAt)->diffInMinutes($order->created_at, true));
            }
        }

        $salesChange = $salesPreviousRangeCents === 0
            ? 0
            : round((($salesInRangeCents - $salesPreviousRangeCents) / $salesPreviousRangeCents) * 100, 2);

        return response()->json([
            'orders' => (clone $ordersInRange)->count(),
            'orders_today' => (clone $ordersToday)->count(),
            'preparing_orders' => FoodOrder::query()->where('status', OrderStatus::Preparing->value)->count(),
            'sales' => $salesInRangeCents / 100,
            'sales_today' => $salesTodayCents / 100,
            'sales_change_percent' => $salesChange,
            'average_delivery' => $deliveryMinutes->isEmpty() ? 0 : round($deliveryMinutes->avg(), 1),
            'published_meals' => MenuItem::query()->where('is_published', true)->count(),
            'total_meals' => MenuItem::query()->count(),
            'recent_orders' => $recent->map(fn (FoodOrder $order): array => $this->serializer->order($order))->all(),
            'status' => app(PublicCatalogController::class)->status()->getData(true),
            'date_range' => $filters['date_range'] ?? 'today',
        ]);
    }

    public function menuItems(): JsonResponse
    {
        return response()->json([
            'data' => MenuItem::query()
                ->with('category')
                ->orderBy('name')
                ->get()
                ->map(fn (MenuItem $meal): array => $this->serializer->meal($meal))
                ->all(),
        ]);
    }

    public function createMenuItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'category_id' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:3000'],
            'price' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'published' => ['sometimes', 'boolean'],
            'ingredients' => ['sometimes', 'array', 'max:40'],
            'ingredients.*' => ['string', 'max:120'],
            'label' => ['sometimes', 'nullable', 'string', 'max:80'],
            'prep_minutes' => ['sometimes', 'integer', 'min:1', 'max:240'],
            'image' => ['required', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
        ]);

        $category = $this->categoryOrFail($validated['category_id']);
        $slug = $this->uniqueSlug($validated['name']);
        $path = $request->file('image')->store('meals', 'public');

        try {
            $meal = DB::transaction(fn (): MenuItem => MenuItem::query()->create([
                'category_id' => $category->getKey(),
                'name' => $validated['name'],
                'slug' => $slug,
                'description' => $validated['description'],
                'ingredients' => $validated['ingredients'] ?? [],
                'price' => number_format((float) $validated['price'], 2, '.', ''),
                'stock' => $validated['stock'],
                'is_published' => $validated['published'] ?? true,
                'image_path' => $path,
                'label' => $validated['label'] ?? null,
                'prep_minutes' => $validated['prep_minutes'] ?? 20,
            ]));
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($path);
            throw $exception;
        }

        return response()->json(['data' => $this->serializer->meal($meal->load('category'))], 201);
    }

    public function updateMenuItem(Request $request, int $id): JsonResponse
    {
        $meal = MenuItem::query()->whereKey($id)->firstOrFail();
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:160'],
            'category_id' => ['sometimes', 'required', 'string', 'max:100'],
            'description' => ['sometimes', 'required', 'string', 'max:3000'],
            'price' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:100000'],
            'stock' => ['sometimes', 'required', 'integer', 'min:0', 'max:100000'],
            'published' => ['sometimes', 'required', 'boolean'],
            'ingredients' => ['sometimes', 'array', 'max:40'],
            'ingredients.*' => ['string', 'max:120'],
            'label' => ['sometimes', 'nullable', 'string', 'max:80'],
            'prep_minutes' => ['sometimes', 'integer', 'min:1', 'max:240'],
            'image' => ['sometimes', 'required', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
        ]);

        if (isset($validated['category_id'])) {
            $validated['category_id'] = $this->categoryOrFail($validated['category_id'])->getKey();
        }
        if (isset($validated['name']) && $validated['name'] !== $meal->name) {
            $validated['slug'] = $this->uniqueSlug($validated['name'], $meal->getKey());
        }
        if (isset($validated['price'])) {
            $validated['price'] = number_format((float) $validated['price'], 2, '.', '');
        }
        if (array_key_exists('published', $validated)) {
            $validated['is_published'] = $validated['published'];
            unset($validated['published']);
        }
        $previousImagePath = $meal->image_path;
        $replacementImagePath = null;
        if ($request->hasFile('image')) {
            $replacementImagePath = $request->file('image')->store('meals', 'public');
            $validated['image_path'] = $replacementImagePath;
        }
        unset($validated['image']);
        try {
            DB::transaction(fn () => $meal->update($validated));
        } catch (Throwable $exception) {
            if ($replacementImagePath !== null) {
                Storage::disk('public')->delete($replacementImagePath);
            }
            throw $exception;
        }
        if (
            $replacementImagePath !== null
            && $previousImagePath !== null
            && ! OrderItem::query()->where('image_path', $previousImagePath)->exists()
        ) {
            Storage::disk('public')->delete($previousImagePath);
        }

        return response()->json(['data' => $this->serializer->meal($meal->refresh()->load('category'))]);
    }

    public function updateHours(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'weekly_hours' => ['required', 'array', 'size:7'],
            'weekly_hours.*.day' => ['required', 'string', 'in:Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday', 'distinct'],
            'weekly_hours.*.closed' => ['required', 'boolean'],
            'weekly_hours.*.open' => ['required', 'date_format:H:i'],
            'weekly_hours.*.close' => ['required', 'date_format:H:i'],
        ]);

        foreach ($validated['weekly_hours'] as $index => $hour) {
            if (! $hour['closed'] && $hour['close'] <= $hour['open']) {
                throw new ApiException(ApiErrorCode::Validation, 'Closing time must be later than opening time.', 422, [
                    "weekly_hours.{$index}.close" => ['The close time must be later than the open time.'],
                ]);
            }
        }

        DB::transaction(function () use ($validated): void {
            foreach ($validated['weekly_hours'] as $hour) {
                StoreHour::query()->updateOrCreate(
                    ['day' => $hour['day']],
                    [
                        'open' => $hour['open'],
                        'close' => $hour['close'],
                        'closed' => $hour['closed'],
                    ],
                );
            }
        });

        return response()->json([
            'data' => StoreHour::query()
                ->get()
                ->sortBy(fn (StoreHour $hour): int => array_search($hour->day, self::WEEKDAYS, true))
                ->values()
                ->map(fn (StoreHour $hour): array => [
                    'day' => $hour->day,
                    'open' => $hour->open === null ? '' : substr((string) $hour->open, 0, 5),
                    'close' => $hour->close === null ? '' : substr((string) $hour->close, 0, 5),
                    'closed' => (bool) $hour->closed,
                ])->all(),
        ]);
    }

    public function updateStoreStatus(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'is_open' => ['required', 'boolean'],
            'accepts_orders' => ['required', 'boolean'],
            'reason' => ['nullable', 'string', 'max:240'],
            'estimated_delivery_minutes' => ['required', 'integer', 'min:1', 'max:240'],
        ]);

        $settings = StoreSetting::query()->first();
        if ($settings === null) {
            $settings = StoreSetting::query()->create([
                'is_open' => $validated['is_open'],
                'accepts_orders' => $validated['accepts_orders'],
                'pause_reason' => $validated['reason'] ?? null,
                'estimated_delivery_minutes' => $validated['estimated_delivery_minutes'],
            ]);
        } else {
            $settings->update([
                'is_open' => $validated['is_open'],
                'accepts_orders' => $validated['accepts_orders'],
                'pause_reason' => $validated['reason'] ?? null,
                'estimated_delivery_minutes' => $validated['estimated_delivery_minutes'],
            ]);
        }

        return response()->json($this->storeStatus());
    }

    public function orders(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['sometimes', 'in:confirmed,preparing,ready,dispatched,delivered,cancelled'],
            'date' => ['sometimes', 'date_format:Y-m-d'],
            'search' => ['sometimes', 'string', 'max:120'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $query = FoodOrder::query()->with(['customer', 'address', 'items']);
        $query->when(isset($filters['status']), fn (Builder $builder) => $builder->where('status', $filters['status']));
        $query->when(isset($filters['date']), fn (Builder $builder) => $builder->whereDate('created_at', $filters['date']));
        $query->when(isset($filters['search']), fn (Builder $builder) => $builder->where(function (Builder $subquery) use ($filters): void {
            $subquery->where('order_number', 'like', '%'.$filters['search'].'%')
                ->orWhereHas('customer', fn (Builder $customer) => $customer
                    ->where('name', 'like', '%'.$filters['search'].'%')
                    ->orWhere('email', 'like', '%'.$filters['search'].'%'));
        }));
        $page = $query->latest()->paginate((int) ($filters['per_page'] ?? 50));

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

    public function updateOrderStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:confirmed,preparing,ready,dispatched,delivered,cancelled'],
            'estimated_delivery_minutes' => ['sometimes', 'integer', 'min:1', 'max:240'],
        ]);
        $next = OrderStatus::from($validated['status']);

        $order = DB::transaction(function () use ($id, $next, $validated, $request): FoodOrder {
            $order = FoodOrder::query()->whereKey($id)->lockForUpdate()->firstOrFail();
            if (! $order->status->mayAdvanceTo($next)) {
                throw new ApiException(ApiErrorCode::Conflict, 'The order cannot move from its current status to the requested status.', 409);
            }

            if ($next === OrderStatus::Cancelled) {
                foreach ($order->items as $line) {
                    MenuItem::query()->whereKey($line->menu_item_id)->lockForUpdate()->increment('stock', $line->quantity);
                }
            }

            $order->status = $next;
            if (isset($validated['estimated_delivery_minutes'])) {
                $order->estimated_delivery_minutes = $validated['estimated_delivery_minutes'];
            }
            $order->save();
            OrderStatusHistory::query()->create([
                'order_id' => $order->getKey(),
                'status' => $next,
                'note' => null,
                'actor_id' => $request->user()->getKey(),
                'created_at' => now(),
            ]);

            return $order->fresh(['customer', 'address', 'items']);
        });

        return response()->json(['data' => $this->serializer->order($order)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function storeStatus(): array
    {
        return app(PublicCatalogController::class)->status()->getData(true);
    }

    private function categoryOrFail(string $idOrSlug): MenuCategory
    {
        $category = MenuCategory::query()
            ->where('slug', $idOrSlug)
            ->orWhere('id', $idOrSlug)
            ->first();

        if ($category === null) {
            throw new ApiException(ApiErrorCode::Validation, 'The selected category does not exist.', 422, [
                'category_id' => ['The selected category is invalid.'],
            ]);
        }

        return $category;
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        $slug = $base;
        $suffix = 2;
        while (MenuItem::query()->where('slug', $slug)
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists()) {
            $slug = $base.'-'.$suffix++;
        }

        return $slug;
    }
}
