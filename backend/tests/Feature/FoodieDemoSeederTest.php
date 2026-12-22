<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FoodieDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_adds_a_sample_catalog_without_creating_accounts(): void
    {
        Storage::fake('public');

        $this->seed();

        $this->assertDatabaseCount('menu_categories', 3);
        $this->assertDatabaseCount('menu_items', 4);
        $this->assertDatabaseCount('store_hours', 7);
        $this->assertDatabaseCount('store_settings', 1);
        $this->assertSame(0, User::query()->count());
        Storage::disk('public')->assertExists('meals/pizza.jpg');
        Storage::disk('public')->assertExists('meals/burger.jpg');
        Storage::disk('public')->assertExists('meals/pasta.jpg');
        Storage::disk('public')->assertExists('meals/salad.jpg');

        $this->getJson('/api/menu/items')
            ->assertOk()
            ->assertJsonPath('pagination.total', 4);
    }

    public function test_database_seeder_is_repeatable_and_preserves_existing_meal_edits(): void
    {
        Storage::fake('public');
        $this->seed();

        MenuItem::query()->where('slug', 'garden-margherita-pizza')
            ->update(['name' => 'Manager-customized pizza']);

        $this->seed();

        $this->assertDatabaseCount('menu_categories', 3);
        $this->assertDatabaseCount('menu_items', 4);
        $this->assertDatabaseHas('menu_items', [
            'slug' => 'garden-margherita-pizza',
            'name' => 'Manager-customized pizza',
        ]);
        $this->assertDatabaseCount('store_hours', 7);
        $this->assertDatabaseCount('store_settings', 1);
    }
}
