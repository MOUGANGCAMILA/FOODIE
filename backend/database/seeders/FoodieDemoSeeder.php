<?php

namespace Database\Seeders;

use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\StoreHour;
use App\Models\StoreSetting;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class FoodieDemoSeeder extends Seeder
{
    private const CATEGORIES = [
        ['name' => 'Signature Mains', 'slug' => 'signature-mains'],
        ['name' => 'Fresh Bowls', 'slug' => 'fresh-bowls'],
        ['name' => 'Garden Salads', 'slug' => 'garden-salads'],
    ];

    private const MEALS = [
        [
            'name' => 'Garden Margherita Pizza',
            'slug' => 'garden-margherita-pizza',
            'category' => 'signature-mains',
            'description' => 'Stone-baked pizza with ripe tomato, basil, and creamy mozzarella.',
            'ingredients' => ['tomato', 'mozzarella', 'fresh basil', 'olive oil'],
            'price' => 14.50,
            'stock' => 18,
            'image' => 'pizza.jpg',
            'label' => 'Bestseller',
            'prep_minutes' => 22,
        ],
        [
            'name' => 'Smoky House Burger',
            'slug' => 'smoky-house-burger',
            'category' => 'signature-mains',
            'description' => 'A flame-grilled burger with crisp greens and our signature smoky sauce.',
            'ingredients' => ['beef patty', 'brioche bun', 'lettuce', 'tomato', 'smoky sauce'],
            'price' => 16.50,
            'stock' => 16,
            'image' => 'burger.jpg',
            'label' => 'Chef favourite',
            'prep_minutes' => 20,
        ],
        [
            'name' => 'Roasted Garden Pasta',
            'slug' => 'roasted-garden-pasta',
            'category' => 'fresh-bowls',
            'description' => 'Comforting pasta tossed with roasted vegetables and a light herb dressing.',
            'ingredients' => ['pasta', 'roasted vegetables', 'parmesan', 'herbs'],
            'price' => 13.75,
            'stock' => 14,
            'image' => 'pasta.jpg',
            'label' => null,
            'prep_minutes' => 18,
        ],
        [
            'name' => 'Market Garden Salad',
            'slug' => 'market-garden-salad',
            'category' => 'garden-salads',
            'description' => 'A vibrant seasonal salad with crunchy greens and a bright house vinaigrette.',
            'ingredients' => ['mixed greens', 'cucumber', 'tomato', 'house vinaigrette'],
            'price' => 11.50,
            'stock' => 20,
            'image' => 'salad.jpg',
            'label' => 'Fresh pick',
            'prep_minutes' => 12,
        ],
    ];

    private const DAYS = [
        'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
    ];

    public function run(): void
    {
        $categories = [];

        foreach (self::CATEGORIES as $category) {
            $categories[$category['slug']] = MenuCategory::query()->firstOrCreate(
                ['slug' => $category['slug']],
                ['name' => $category['name'], 'is_published' => true],
            );
        }

        foreach (self::MEALS as $meal) {
            $source = __DIR__.'/assets/'.$meal['image'];
            if (! is_file($source)) {
                throw new RuntimeException("Missing demo meal image: {$source}");
            }

            $imagePath = 'meals/'.$meal['image'];
            $contents = file_get_contents($source);
            if ($contents === false) {
                throw new RuntimeException("Unable to read demo meal image: {$source}");
            }

            Storage::disk('public')->put($imagePath, $contents);

            MenuItem::query()->firstOrCreate(
                ['slug' => $meal['slug']],
                [
                    'category_id' => $categories[$meal['category']]->id,
                    'name' => $meal['name'],
                    'description' => $meal['description'],
                    'ingredients' => $meal['ingredients'],
                    'price' => $meal['price'],
                    'stock' => $meal['stock'],
                    'is_published' => true,
                    'image_path' => $imagePath,
                    'label' => $meal['label'],
                    'prep_minutes' => $meal['prep_minutes'],
                ],
            );
        }

        foreach (self::DAYS as $day) {
            StoreHour::query()->firstOrCreate(
                ['day' => $day],
                ['open' => '10:00', 'close' => '22:00', 'closed' => false],
            );
        }

        StoreSetting::query()->firstOrCreate([], [
            'is_open' => true,
            'accepts_orders' => true,
            'pause_reason' => null,
            'estimated_delivery_minutes' => 35,
        ]);
    }
}
