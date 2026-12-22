<?php

namespace App\Support;

use App\Models\DeliveryAddress;
use App\Models\FoodOrder;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

class FoodieSerializer
{
    /**
     * @return array<string, mixed>
     */
    public function user(User $user, bool $manager = false): array
    {
        $profile = [
            'id' => (string) $user->getKey(),
            'name' => $user->name,
            'email' => $user->email,
        ];

        if ($manager) {
            $profile['role'] = 'manager';
        } else {
            $profile['phone'] = $user->phone;
        }

        return $profile;
    }

    /**
     * @return array<string, mixed>
     */
    public function category(MenuCategory $category): array
    {
        return [
            'id' => (string) $category->getKey(),
            'name' => $category->name,
            'slug' => $category->slug,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function meal(MenuItem $meal): array
    {
        $image = $meal->image_path
            ? Storage::disk('public')->url($meal->image_path)
            : null;

        return [
            'id' => (string) $meal->getKey(),
            'slug' => $meal->slug,
            'name' => $meal->name,
            'category' => $meal->category?->name,
            'category_id' => (string) $meal->category_id,
            'description' => $meal->description,
            'ingredients' => $meal->ingredients ?? [],
            'price' => (float) $meal->price,
            'stock' => (int) $meal->stock,
            'published' => (bool) $meal->is_published,
            'image' => $image,
            'image_url' => $image,
            'label' => $meal->label ?? $meal->category?->name,
            'prep_minutes' => (int) ($meal->prep_minutes ?? 20),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function address(DeliveryAddress $address): array
    {
        return [
            'id' => (string) $address->getKey(),
            'label' => $address->label,
            'address' => $address->address,
            'city' => $address->city,
            'phone' => $address->phone,
            'delivery_notes' => $address->delivery_notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function order(FoodOrder $order): array
    {
        $order->loadMissing(['customer', 'address', 'items']);

        return [
            'id' => (string) $order->getKey(),
            'order_number' => $order->order_number,
            'customer' => $order->customer ? $this->user($order->customer) : null,
            'items' => $order->items->map(fn ($item): array => [
                'meal_id' => (string) $item->menu_item_id,
                'meal_name' => $item->meal_name,
                'image' => $item->image_path ? Storage::disk('public')->url($item->image_path) : null,
                'quantity' => (int) $item->quantity,
                'unit_price' => (float) $item->unit_price,
            ])->all(),
            'address' => $order->delivery_address_snapshot
                ?? ($order->address ? $this->address($order->address) : null),
            'status' => $order->status->value,
            'payment_method' => 'cash_on_delivery',
            'subtotal' => (float) $order->subtotal,
            'delivery_fee' => (float) $order->delivery_fee,
            'total' => (float) $order->total,
            'created_at' => $order->created_at?->toIso8601String(),
            'estimated_delivery_minutes' => (int) $order->estimated_delivery_minutes,
            'notes' => $order->notes ?? '',
        ];
    }
}
