<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StoreHour extends Model
{
    protected $table = 'store_hours';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['closed' => 'boolean'];
    }
}
