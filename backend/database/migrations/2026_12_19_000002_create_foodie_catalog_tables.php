<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('menu_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('slug', 140)->unique();
            $table->boolean('is_published')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('menu_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('menu_categories')->restrictOnDelete();
            $table->string('name', 160);
            $table->string('slug', 180)->unique();
            $table->text('description');
            $table->json('ingredients')->nullable();
            $table->decimal('price', 10, 2);
            $table->unsignedInteger('stock')->default(0);
            $table->boolean('is_published')->default(false);
            $table->string('image_path')->nullable();
            $table->string('label', 80)->nullable();
            $table->unsignedSmallInteger('prep_minutes')->default(20);
            $table->timestamps();
            $table->index(['is_published', 'stock']);
            $table->index('name');
        });

        Schema::create('delivery_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $table->string('label', 80);
            $table->string('address', 500);
            $table->string('city', 120)->nullable();
            $table->string('phone', 40);
            $table->text('delivery_notes')->nullable();
            $table->timestamps();
            $table->index(['customer_id', 'created_at']);
        });

        Schema::create('store_hours', function (Blueprint $table) {
            $table->id();
            $table->string('day', 9)->unique();
            $table->time('open');
            $table->time('close');
            $table->boolean('closed')->default(false);
            $table->timestamps();
        });

        Schema::create('store_settings', function (Blueprint $table) {
            $table->id();
            $table->boolean('is_open')->default(false);
            $table->boolean('accepts_orders')->default(false);
            $table->string('pause_reason', 240)->nullable();
            $table->unsignedSmallInteger('estimated_delivery_minutes')->default(32);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_settings');
        Schema::dropIfExists('store_hours');
        Schema::dropIfExists('delivery_addresses');
        Schema::dropIfExists('menu_items');
        Schema::dropIfExists('menu_categories');
    }
};
