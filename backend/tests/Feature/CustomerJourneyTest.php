<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\MenuItem;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CustomerJourneyTest extends TestCase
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

    public function test_public_catalog_supports_filters_and_reports_the_seeded_schedule(): void
    {
        Storage::fake('public');
        $this->seed();

        $this->getJson('/api/menu/items?category=signature-mains&sort=price_desc')
            ->assertOk()
            ->assertJsonPath('pagination.total', 2)
            ->assertJsonPath('data.0.slug', 'smoky-house-burger');

        $this->getJson('/api/menu/items?search=Garden%20Salad')
            ->assertOk()
            ->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('data.0.slug', 'market-garden-salad');

        $this->getJson('/api/menu/items/market-garden-salad')
            ->assertOk()
            ->assertJsonPath('data.name', 'Market Garden Salad');
        $this->getJson('/api/store/hours')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonPath('data.0.day', 'Monday');
        $this->getJson('/api/store/status')
            ->assertOk()
            ->assertJsonPath('is_open', true)
            ->assertJsonPath('accepts_orders', true);
    }

    public function test_customer_can_register_manage_addresses_order_meals_and_view_order_history(): void
    {
        Storage::fake('public');
        $this->seed();

        $this->postJson('/api/customer/register', [
            'name' => 'Camila Customer',
            'email' => 'camila@example.test',
            'password' => 'customer-password-123',
            'phone' => '+1 555 0100',
        ])
            ->assertCreated()
            ->assertJsonPath('customer.email', 'camila@example.test');

        $customer = User::query()->where('email', 'camila@example.test')->firstOrFail();
        $token = $customer->createToken('test-session')->plainTextToken;

        $addressResponse = $this->withToken($token)->postJson('/api/customer/addresses', [
            'label' => 'Home',
            'address' => '123 Market Street',
            'city' => 'Springfield',
            'phone' => '+1 555 0100',
            'delivery_notes' => 'Ring the bell.',
        ])->assertCreated();
        $addressId = $addressResponse->json('data.id');

        $this->withToken($token)->patchJson("/api/customer/addresses/{$addressId}", [
            'delivery_notes' => 'Leave with concierge.',
        ])
            ->assertOk()
            ->assertJsonPath('data.delivery_notes', 'Leave with concierge.');

        $meal = MenuItem::query()->where('slug', 'garden-margherita-pizza')->firstOrFail();
        $originalStock = $meal->stock;
        $orderResponse = $this->withToken($token)->postJson('/api/orders', [
            'items' => [['meal_id' => $meal->id, 'quantity' => 2]],
            'address_id' => $addressId,
            'payment_method' => 'cash_on_delivery',
            'notes' => 'No cutlery, please.',
        ])->assertCreated()
            ->assertJsonPath('order.status', 'confirmed')
            ->assertJsonPath('totals.subtotal', 29);

        $orderId = $orderResponse->json('order.id');
        $this->assertDatabaseHas('menu_items', ['id' => $meal->id, 'stock' => $originalStock - 2]);

        $this->withToken($token)->getJson('/api/customer/orders')
            ->assertOk()
            ->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('data.0.id', (string) $orderId);

        $this->withToken($token)->getJson("/api/customer/orders/{$orderId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'confirmed')
            ->assertJsonPath('timeline.0.status', 'confirmed');

        $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);
        $this->actingAs($otherCustomer, 'sanctum')
            ->getJson("/api/customer/orders/{$orderId}")
            ->assertNotFound();

        auth()->forgetGuards();
        $this->withToken($token)->deleteJson("/api/customer/addresses/{$addressId}")
            ->assertOk();
        $this->withToken($token)->getJson('/api/customer/addresses')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_customer_cannot_order_when_the_store_is_closed_or_stock_is_insufficient(): void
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
        $payload = [
            'items' => [['meal_id' => $meal->id, 'quantity' => 1]],
            'address_id' => $address->id,
            'payment_method' => 'cash_on_delivery',
        ];

        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        auth()->forgetGuards();
        $meal->update(['stock' => 0]);
        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/orders', $payload)
            ->assertConflict();

        auth()->forgetGuards();
        \App\Models\StoreSetting::query()->first()->update(['is_open' => false]);
        $this->actingAs($customer, 'sanctum')
            ->postJson('/api/orders', $payload)
            ->assertConflict();
    }
}
