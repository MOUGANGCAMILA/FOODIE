<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\StoreHour;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ManagerWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-04-15 12:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_manager_can_publish_meals_set_hours_and_control_store_status(): void
    {
        Storage::fake('public');
        $this->seed();
        $manager = User::factory()->create(['role' => UserRole::Manager]);
        $this->actingAs($manager, 'sanctum');

        $category = MenuCategory::query()->where('slug', 'fresh-bowls')->firstOrFail();
        $image = new UploadedFile(
            base_path('database/seeders/assets/pizza.jpg'),
            'new-menu-item.jpg',
            'image/jpeg',
            null,
            true,
        );
        $createResponse = $this->post('/api/manager/menu/items', [
            'name' => 'Lemon Herb Bowl',
            'category_id' => $category->slug,
            'description' => 'A bright bowl with seasonal herbs.',
            'price' => '15.25',
            'stock' => '9',
            'published' => '1',
            'ingredients' => ['rice', 'lemon', 'herbs'],
            'image' => $image,
        ])->assertCreated();

        $mealId = $createResponse->json('data.id');
        $this->assertDatabaseHas('menu_items', [
            'id' => $mealId,
            'slug' => 'lemon-herb-bowl',
            'is_published' => true,
            'stock' => 9,
        ]);

        $this->patchJson("/api/manager/menu/items/{$mealId}", [
            'name' => 'Lemon Herb Bowl Deluxe',
            'price' => 17.50,
            'stock' => 7,
            'published' => false,
        ])->assertOk()
            ->assertJsonPath('data.slug', 'lemon-herb-bowl-deluxe')
            ->assertJsonPath('data.published', false);

        $days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        $weeklyHours = array_map(fn (string $day): array => [
            'day' => $day,
            'open' => '09:00',
            'close' => '21:00',
            'closed' => false,
        ], $days);
        $this->putJson('/api/manager/store/hours', ['weekly_hours' => $weeklyHours])
            ->assertOk()
            ->assertJsonCount(7, 'data');
        $this->assertDatabaseHas('store_hours', ['day' => 'Wednesday', 'open' => '09:00']);

        $this->patchJson('/api/manager/store/status', [
            'is_open' => true,
            'accepts_orders' => true,
            'estimated_delivery_minutes' => 40,
        ])
            ->assertOk()
            ->assertJsonPath('is_open', true)
            ->assertJsonPath('estimated_delivery_minutes', 40);

        $this->getJson('/api/manager/dashboard?date_range=7d')
            ->assertOk()
            ->assertJsonPath('date_range', '7d')
            ->assertJsonPath('published_meals', 4)
            ->assertJsonPath('total_meals', 5);
    }

    public function test_manager_can_filter_orders_and_cancel_an_order_to_restore_stock(): void
    {
        Storage::fake('public');
        $this->seed();
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $address = $customer->addresses()->create([
            'label' => 'Home',
            'address' => '123 Market Street',
            'city' => 'Springfield',
            'phone' => '+1 555 0100',
        ]);
        $meal = MenuItem::query()->where('slug', 'garden-margherita-pizza')->firstOrFail();
        $originalStock = $meal->stock;

        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/orders', [
                'items' => [['meal_id' => $meal->id, 'quantity' => 2]],
                'address_id' => $address->id,
                'payment_method' => 'cash_on_delivery',
            ])->assertCreated();
        $orderId = (int) \App\Models\FoodOrder::query()->value('id');
        auth()->forgetGuards();

        $manager = User::factory()->create(['role' => UserRole::Manager]);
        $this->actingAs($manager, 'sanctum')
            ->getJson('/api/manager/orders?status=confirmed&search='.$customer->email)
            ->assertOk()
            ->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('data.0.status', 'confirmed');

        $this->patchJson("/api/manager/orders/{$orderId}/status", ['status' => 'preparing'])
            ->assertOk()
            ->assertJsonPath('data.status', 'preparing');
        $this->patchJson("/api/manager/orders/{$orderId}/status", ['status' => 'cancelled'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertDatabaseHas('menu_items', ['id' => $meal->id, 'stock' => $originalStock]);
        $this->assertDatabaseHas('order_status_history', [
            'order_id' => $orderId,
            'status' => 'cancelled',
            'actor_id' => $manager->id,
        ]);
        $this->patchJson("/api/manager/orders/{$orderId}/status", ['status' => 'delivered'])
            ->assertConflict();
    }

    public function test_manager_hours_reject_invalid_ranges_and_manager_login_rejects_customer_accounts(): void
    {
        Storage::fake('public');
        $this->seed();
        $manager = User::factory()->create(['role' => UserRole::Manager]);
        $this->postJson('/api/manager/login', [
            'email' => $manager->email,
            'password' => 'password',
        ])->assertOk()
            ->assertJsonPath('manager.role', 'manager');

        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $this->postJson('/api/manager/login', [
            'email' => $customer->email,
            'password' => 'password',
        ])->assertUnauthorized();

        auth()->forgetGuards();
        $manager = User::query()->where('role', UserRole::Manager->value)->firstOrFail();
        $this->actingAs($manager, 'sanctum')
            ->putJson('/api/manager/store/hours', [
                'weekly_hours' => [[
                    'day' => 'Wednesday',
                    'open' => '18:00',
                    'close' => '09:00',
                    'closed' => false,
                ]],
            ])
            ->assertUnprocessable();
        $this->assertSame(7, StoreHour::query()->count());
    }
}
