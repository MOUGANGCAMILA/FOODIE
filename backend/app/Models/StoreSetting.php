<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StoreSetting extends Model
{
    protected $table = 'store_settings';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'is_open' => 'boolean',
            'accepts_orders' => 'boolean',
            'estimated_delivery_minutes' => 'integer',
        ];
    }
}
