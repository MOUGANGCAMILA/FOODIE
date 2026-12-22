<?php

namespace App\Http\Controllers\Api;

use App\Enums\ApiErrorCode;
use App\Http\Controllers\Controller;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\StoreHour;
use App\Models\StoreSetting;
use App\Support\FoodieSerializer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Throwable;

class PublicCatalogController extends Controller
{
    private const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    public function __construct(private readonly FoodieSerializer $serializer) {}

    public function health(): JsonResponse
    {
        try {
            DB::select('SELECT 1');

            return response()->json([
                'status' => 'ok',
                'services' => ['database' => 'ok'],
            ]);
        } catch (Throwable) {
            return response()->json([
                'status' => 'unavailable',
                'services' => ['database' => 'unavailable'],
                'error' => [
                    'code' => ApiErrorCode::Internal->value,
                    'message' => 'A required service is unavailable.',
                ],
            ], 503);
        }
    }

    public function status(): JsonResponse
    {
        $settings = StoreSetting::query()->first();
        $now = now();
        $withinHours = $this->isCurrentlyOpen();
        $isOpen = (bool) ($settings?->is_open ?? false) && $withinHours;
        $acceptsOrders = $isOpen && (bool) ($settings?->accepts_orders ?? false);

        return response()->json([
            'is_open' => $isOpen,
            'accepts_orders' => $acceptsOrders,
            'next_open_at' => $isOpen ? null : $this->nextOpenAt($now),
            'estimated_delivery_minutes' => (int) ($settings?->estimated_delivery_minutes ?? 32),
            'pause_reason' => $settings?->pause_reason,
        ]);
    }

    public function isCurrentlyOpen(): bool
    {
        $now = now();
        $today = StoreHour::query()->where('day', self::WEEKDAYS[$now->dayOfWeekIso - 1])->first();

        return $today !== null
            && ! $today->closed
            && $today->open !== null
            && $today->close !== null
            && $now->format('H:i') >= substr((string) $today->open, 0, 5)
            && $now->format('H:i') < substr((string) $today->close, 0, 5);
    }

    public function hours(): JsonResponse
    {
        return response()->json([
            'data' => StoreHour::query()
                ->orderByRaw("CASE day WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3 WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END")
                ->get()
                ->map(fn (StoreHour $hour): array => $this->hour($hour))
                ->all(),
        ]);
    }

    public function categories(): JsonResponse
    {
        return response()->json([
            'data' => MenuCategory::query()
                ->where('is_published', true)
                ->orderBy('name')
                ->get()
                ->map(fn (MenuCategory $category): array => $this->serializer->category($category))
                ->all(),
        ]);
    }

    public function items(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category' => ['sometimes', 'string', 'max:100'],
            'search' => ['sometimes', 'string', 'max:120'],
            'sort' => ['sometimes', 'in:name,price_asc,price_desc'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $items = MenuItem::query()
            ->with('category')
            ->where('is_published', true)
            ->where('stock', '>', 0)
            ->when(isset($filters['category']), function (Builder $query) use ($filters): void {
                $query->whereHas('category', fn (Builder $categoryQuery) => $categoryQuery
                    ->where('slug', $filters['category'])
                    ->orWhere('id', $filters['category']));
            })
            ->when(isset($filters['search']), fn (Builder $query) => $query->where(function (Builder $subquery) use ($filters): void {
                $subquery->where('name', 'like', '%'.$filters['search'].'%')
                    ->orWhere('description', 'like', '%'.$filters['search'].'%');
            }));

        match ($filters['sort'] ?? 'name') {
            'price_asc' => $items->orderBy('price'),
            'price_desc' => $items->orderByDesc('price'),
            default => $items->orderBy('name'),
        };

        $page = $items->paginate((int) ($filters['per_page'] ?? 50));

        return response()->json([
            'data' => $page->getCollection()
                ->map(fn (MenuItem $meal): array => $this->serializer->meal($meal))
                ->all(),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function item(string $slug): JsonResponse
    {
        $meal = MenuItem::query()
            ->with('category')
            ->where('slug', $slug)
            ->where('is_published', true)
            ->firstOrFail();

        return response()->json(['data' => $this->serializer->meal($meal)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function hour(StoreHour $hour): array
    {
        return [
            'day' => $hour->day,
            'open' => $hour->open === null ? '' : substr((string) $hour->open, 0, 5),
            'close' => $hour->close === null ? '' : substr((string) $hour->close, 0, 5),
            'closed' => (bool) $hour->closed,
        ];
    }

    private function nextOpenAt(Carbon $now): ?string
    {
        for ($offset = 0; $offset < 8; $offset++) {
            $day = $now->copy()->addDays($offset);
            $hour = StoreHour::query()->where('day', self::WEEKDAYS[$day->dayOfWeekIso - 1])->first();
            if ($hour === null || $hour->closed || $hour->open === null) {
                continue;
            }

            $opening = $day->copy()->setTimeFromTimeString($hour->open);
            if ($opening->greaterThan($now)) {
                return $opening->toIso8601String();
            }
        }

        return null;
    }
}
