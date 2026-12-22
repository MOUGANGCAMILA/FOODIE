# FOODIE schema contract

The integration phase owns all migrations and must create these tables without
seeding production/sample records. This contract intentionally does not add or
modify migration files. IDs are unsigned big integers unless noted; timestamps
are UTC; prices and fees are fixed-point `DECIMAL(10,2)`, never floating-point
columns. Use foreign keys with the deletion behavior below and indexes called
out in each section.

## `users`

Extend the Laravel users table:

| Column | Type | Constraints / notes |
|---|---|---|
| `id` | bigint | Primary key |
| `name` | varchar(120) | Required |
| `email` | varchar(255) | Required, unique |
| `phone` | varchar(40) | Nullable for manager accounts; required for customer registration |
| `role` | varchar(16) | Required enum value `customer` or `manager`; default `customer`; indexed |
| `password` | varchar(255) | Required, Laravel password hash |
| `email_verified_at` | timestamp | Nullable |
| `remember_token` | varchar(100) | Nullable |
| `created_at`, `updated_at` | timestamps | Required |

Manager creation is command-only (`php artisan foodie:manager`); public
registration always assigns `customer`. Do not seed an initial manager.

## `personal_access_tokens`

Required by Sanctum bearer tokens: Sanctum's standard schema (`id`, polymorphic
`tokenable_type`/`tokenable_id`, `name`, unique SHA-256 `token`, nullable
`abilities`, nullable `last_used_at`, nullable `expires_at`, timestamps) and
the standard composite tokenable index. Tokens are revoked by deleting the
current token record.

## `menu_categories`

`id`, `name` (varchar 120), unique `slug` (varchar 140),
`is_published` (boolean, default true), timestamps. Index `is_published`.
Categories have many menu items.

## `menu_items`

`id`; `category_id` FK to `menu_categories.id` (restrict delete, indexed);
`name` (varchar 160); unique `slug` (varchar 180); `description` (text);
`ingredients` (JSON array, nullable); `price` (DECIMAL(10,2));
`stock` (unsigned integer, default 0); `is_published` (boolean, default false);
`image_path` (varchar 255, nullable, relative path on the `public` disk only);
`label` (varchar 80, nullable); `prep_minutes` (unsigned small integer,
default 20); timestamps. Add composite index
(`is_published`, `stock`) and an index on `name`.
Expose locally stored images using Laravel's `storage:link`; the API only
accepts validated image uploads and derives URLs from these paths.

## `delivery_addresses`

`id`; `customer_id` FK to `users.id` (cascade delete, indexed);
`label` (varchar 80); `address` (varchar 500); `city` (varchar 120, nullable);
`phone` (varchar 40); `delivery_notes` (text, nullable); timestamps.
Add (`customer_id`, `created_at`) index. Every address query is scoped to its
owning customer.

## `store_hours`

`id`; `day` (varchar 9, unique; full English weekday name);
`open` and `close` (time, required); `closed` (boolean, default false);
timestamps. Enforce one row per day. Closed days still carry valid time values;
opening and closing must be same-day and close later than open. The API accepts
exactly one unique entry for each weekday.

## `store_settings`

One current restaurant row (the API reads the first row): `id`;
`is_open` and `accepts_orders` (boolean, default false);
`pause_reason` (varchar 240, nullable);
`estimated_delivery_minutes` (unsigned small integer, default 32);
timestamps. Do not add mock/default service settings; without a row, service is
closed and does not accept orders.

## `orders`

`id`; `order_number` (varchar 16, unique); `customer_id` FK to `users.id`
(restrict delete, indexed); nullable `address_id` FK to `delivery_addresses.id`
(set null on delete, indexed); `delivery_address_snapshot` (JSON, required;
immutable purchase-time address/phone copy); `status` (varchar 16, values from
`App\Enums\OrderStatus`, indexed); `payment_method` (varchar 32, constrained
to `cash_on_delivery`); `subtotal`, `delivery_fee`, `total`
(DECIMAL(10,2)); `notes` (text, nullable);
`estimated_delivery_minutes` (unsigned small integer); timestamps.
Add (`created_at`, `status`) and (`customer_id`, `created_at`) indexes.
An order references an address owned by that order's customer. Do not add card
data columns.

## `order_items`

`id`; `order_id` FK to `orders.id` (cascade delete, indexed);
`menu_item_id` FK to `menu_items.id` (restrict delete, indexed);
`meal_name` (varchar 160) and `image_path` (varchar 255, nullable) are
immutable purchase-time snapshots; `quantity` (unsigned small integer);
`unit_price`, `line_total` (DECIMAL(10,2)); timestamps. Add unique
(`order_id`, `menu_item_id`) because the API requires distinct meal IDs per
order.

## `order_status_history`

`id`; `order_id` FK to `orders.id` (cascade delete);
`status` (varchar 16, `OrderStatus` value); `note` (varchar 500, nullable);
`actor_id` nullable FK to `users.id` (set null on delete);
`created_at` timestamp. Index (`order_id`, `created_at`). The order transaction
adds its initial `confirmed` record; manager transitions append history rows.

## Existing framework tables

Keep the standard Laravel cache, jobs, password-reset, and session tables only
if selected by deployment configuration. Tests use an in-memory SQLite
connection. No database migration or seeder is part of this backend work.
