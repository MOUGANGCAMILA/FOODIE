<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MenuItem extends Model
{
    protected $table = 'menu_items';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'ingredients' => 'array',
            'price' => 'decimal:2',
            'stock' => 'integer',
            'is_published' => 'boolean',
            'prep_minutes' => 'integer',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(MenuCategory::class, 'category_id');
    }
}
