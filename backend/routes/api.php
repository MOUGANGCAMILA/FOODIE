<?php

use App\Http\Controllers\Api\AssistantController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\ManagerController;
use App\Http\Controllers\Api\PublicCatalogController;
use App\Support\OpenApiDocument;
use Illuminate\Support\Facades\Route;

Route::get('/health', [PublicCatalogController::class, 'health']);
Route::get('/store/status', [PublicCatalogController::class, 'status']);
Route::get('/store/hours', [PublicCatalogController::class, 'hours']);
Route::get('/menu/categories', [PublicCatalogController::class, 'categories']);
Route::get('/menu/items', [PublicCatalogController::class, 'items']);
Route::get('/menu/items/{slug}', [PublicCatalogController::class, 'item'])->where('slug', '[a-z0-9-]+');
Route::get('/openapi.json', fn () => response()->json(app(OpenApiDocument::class)->document()));

Route::prefix('customer')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:3,1');
    Route::post('/login', [AuthController::class, 'customerLogin'])->middleware('throttle:5,1');
    Route::post('/forgot-password', [AuthController::class, 'sendCustomerPasswordResetLink'])->middleware('throttle:3,1');
    Route::post('/reset-password', [AuthController::class, 'resetCustomerPassword'])->middleware('throttle:5,1');

    Route::middleware(['auth:sanctum', 'role:customer'])->group(function (): void {
        Route::get('/me', [AuthController::class, 'customerProfile']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/addresses', [CustomerController::class, 'addresses']);
        Route::post('/addresses', [CustomerController::class, 'saveAddress']);
        Route::patch('/addresses/{id}', [CustomerController::class, 'updateAddress'])->whereNumber('id');
        Route::delete('/addresses/{id}', [CustomerController::class, 'deleteAddress'])->whereNumber('id');
        Route::get('/orders', [CustomerController::class, 'orders']);
        Route::get('/orders/{id}', [CustomerController::class, 'order'])->whereNumber('id');
        Route::post('/assistant/chat', [AssistantController::class, 'customerChat'])->middleware('throttle:6,1');
    });
});

Route::post('/orders', [CustomerController::class, 'placeOrder'])
    ->middleware(['auth:sanctum', 'role:customer']);

Route::prefix('manager')->group(function (): void {
    Route::post('/login', [AuthController::class, 'managerLogin'])->middleware('throttle:5,1');
    Route::post('/forgot-password', [AuthController::class, 'sendManagerPasswordResetLink'])->middleware('throttle:3,1');
    Route::post('/reset-password', [AuthController::class, 'resetManagerPassword'])->middleware('throttle:5,1');

    Route::middleware(['auth:sanctum', 'role:manager'])->group(function (): void {
        Route::get('/me', [AuthController::class, 'managerProfile']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/dashboard', [ManagerController::class, 'dashboard']);
        Route::get('/menu/items', [ManagerController::class, 'menuItems']);
        Route::post('/menu/items', [ManagerController::class, 'createMenuItem']);
        Route::patch('/menu/items/{id}', [ManagerController::class, 'updateMenuItem'])->whereNumber('id');
        Route::put('/store/hours', [ManagerController::class, 'updateHours']);
        Route::patch('/store/status', [ManagerController::class, 'updateStoreStatus']);
        Route::get('/orders', [ManagerController::class, 'orders']);
        Route::patch('/orders/{id}/status', [ManagerController::class, 'updateOrderStatus'])->whereNumber('id');
        Route::post('/assistant/chat', [AssistantController::class, 'managerChat'])->middleware('throttle:6,1');
    });
});
