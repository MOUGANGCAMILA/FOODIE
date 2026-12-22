# FOODIE

FOODIE is a local restaurant ordering and operations app with separate customer
and manager portals. The Next.js App Router routes are organized under
`frontend/app/[locale]`; English and French URLs use `/en/...` and `/fr/...`.
The customer storefront starts at `/en`, and the protected manager portal starts
at `/en/manager/login`. The backend is Laravel/PHP and the frontend is
Next.js/TypeScript.

## Local development

### Requirements

- PHP 8.5 with `pdo_mysql`
- Composer 2
- Node.js 24 and npm
- MySQL 8 (a local MySQL service or Docker)

### Install

From the repository root:

```text
composer --working-dir=backend install
npm --prefix frontend ci
```

Create `backend/.env` from `backend/.env.example`, generate a local Laravel key,
and set `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE=foodie`,
`DB_USERNAME`, and `DB_PASSWORD` for your local MySQL/MariaDB account. Create
the `foodie` database if it does not exist. Do not commit `.env` files.

Apply the schema and create the public upload link:

```text
php backend/artisan key:generate
php backend/artisan migrate
php backend/artisan storage:link
php backend/artisan db:seed
```

The optional, repeatable demo seeder adds three menu categories, four published
meals with photos, weekly opening hours, and store defaults. It does not create
accounts or overwrite existing catalog/settings rows. To start with a blank
catalog, omit `db:seed`. Create the first manager account interactively with
`php backend/artisan foodie:manager`; customer registration creates customer
accounts only.

### View the database in phpMyAdmin

With XAMPP, start Apache and MySQL in the XAMPP Control Panel and open
`http://localhost/phpmyadmin`. Sign in with the MySQL username and password
configured in `backend/.env`, then select the `foodie` database in the left
navigation. Open **Structure** to inspect tables and **Browse** to view rows.
After running `php backend/artisan db:seed`, browse `menu_categories`,
`menu_items`, `store_hours`, and `store_settings` to see the sample catalog and
opening schedule. The seeder creates no customer or manager accounts. Customer
and order rows appear through normal registration and checkout. Do not edit the
database schema manually in phpMyAdmin; use migrations.

The Next.js development server proxies `/api/*` to the Laravel API at
`http://127.0.0.1:8000`. No API key or backend credential belongs in frontend
configuration. Start the two processes in separate terminals:

```text
php backend/artisan serve --host=127.0.0.1 --port=8000
npm --prefix frontend run dev
```

Open `http://localhost:3000/en` (or `/fr` for French). The locale middleware
redirects the bare root to the default English route. To use Docker Compose
instead, copy the root
`.env.example` to `.env`, replace its local-only passwords, create
`backend/.env`, and run `docker compose up --build`. The Compose database is
published to local port 3307 by default to avoid colliding with XAMPP; the
backend container uses the private Compose network. Open
`http://localhost:8080` for the Compose phpMyAdmin service and log in with the
`MYSQL_USER` and `MYSQL_PASSWORD` values in the root `.env`. After the database
container is healthy, initialize its schema and manager account with
`docker compose exec backend php artisan migrate`,
`docker compose exec backend php artisan storage:link`,
`docker compose exec backend php artisan db:seed`, and
`docker compose exec backend php artisan foodie:manager`. Docker is optional
for the direct PHP/Node workflow.

### Tests and checks

```text
composer --working-dir=backend test
composer --working-dir=backend validate --no-check-publish
composer --working-dir=backend test:coverage
npm --prefix frontend test
npm --prefix frontend run test:coverage
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Coverage output is generated under `backend/coverage/` and `frontend/coverage/`.
See `TEST_COVERAGE_REPORT.md` for the latest measured results and remaining gaps.

The Laravel unit and feature tests cover the order-status transition graph,
database seeding, customer registration,
addresses, ordering, role boundaries, manager menu and hours operations, order
fulfillment, cancellation stock restoration, and validation paths. Vitest
covers Redux reducers/store isolation, order calculations, and API resource
loading. Coverage measurements and remaining gaps are tracked in
`TEST_COVERAGE_REPORT.md`.

The customer portal is at `http://localhost:3000/en`; manager sign-in is at
`http://localhost:3000/en/manager/login`. French equivalents start with
`/fr/`. Manager APIs enforce the manager role
server-side. Customer and manager AI assistants use separate server-side
contexts and remain unavailable until an OpenAI-compatible provider is
configured privately with `AI_PROVIDER=openai-compatible`, `AI_MODEL`,
`AI_BASE_URL`, and `AI_API_KEY` in the backend environment. No API key belongs
in frontend configuration. Online payments are not enabled; checkout supports
cash on delivery only.

### Languages, themes, and password recovery

The customer and manager portals support English and French through the
language switcher. Each route is nested under its locale (`/en/...` or
`/fr/...`), and the switcher keeps the current page while changing locale. The
theme control supports light, dark, and system appearance and persists the
selection in the browser.

Password recovery is separate for each portal:

- Customers request a link at `/en/account/forgot-password` or
  `/fr/account/forgot-password`; the reset page is
  `/en/account/reset-password` or `/fr/account/reset-password`.
- Managers request a link at `/en/manager/forgot-password` or
  `/fr/manager/forgot-password`; the reset page is
  `/en/manager/reset-password` or `/fr/manager/reset-password`.

The backend sends reset notifications through Laravel Mail. The local
`backend/.env.example` uses `MAIL_MAILER=log`, so reset links are written to
`backend/storage/logs/laravel.log` for local testing rather than emailed.
Configure `MAIL_MAILER=smtp` and the SMTP host, port, username, password, and
encryption privately in `backend/.env` to send real email. Keep mail credentials
out of source control. Reset requests return the same response whether or not
an account exists, and reset links are restricted to the matching customer or
manager role.

## Project layout

- `frontend/app/[locale]/` — localized App Router layout and customer/manager
  pages; the locale segment is validated and supplies dictionaries/providers.
- `frontend/app/globals.css` — shared application styles.
- `frontend/middleware.ts` — next-intl locale routing and locale-prefix redirects.
- `frontend/src/i18n/` and `frontend/messages/` — route/navigation config,
  request config, and English/French dictionaries.
- `frontend/src/` — shared customer/manager components, typed API client,
  Redux Toolkit state, tests, and UI utilities.
- `frontend/src/store/` — Redux Toolkit store, auth and basket slices, and
  typed React-Redux hooks
- `frontend/src/context/AppContext.tsx` — compatibility hooks and initial
  session/basket hydration backed by Redux
- `backend/` — Laravel REST API, Sanctum auth, role enforcement, local image
  storage and API contract
- `images/` — supplied brand and food assets
- `.azure/integration-plan.md` — integration hand-off details
