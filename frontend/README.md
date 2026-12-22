# FOODIE frontend

Next.js customer ordering and manager operations portals. Run commands from this
folder:

```powershell
npm install
npm run dev
npm test
npm run build
```

Localized routes live under `app/[locale]/`. The next-intl middleware uses
`/en/...` and `/fr/...` prefixes and redirects the bare root to the default
English route. Copy `.env.example` to `.env.local` to configure the API
connection. With `NEXT_PUBLIC_API_URL` empty, the browser sends same-origin
`/api/*` requests and `next.config.ts` proxies them to Laravel at
`http://127.0.0.1:8000`. Set the variable only when connecting to another API
host. The only frontend/backend swap is `src/api/index.ts`; all page data is
accessed through that API seam.

Customer pages are `/{locale}`, `/{locale}/meals/[slug]`,
`/{locale}/account`, `/{locale}/account/create`, `/{locale}/checkout`, and
`/{locale}/account/orders/[id]`. Manager access begins at
`/{locale}/manager/login`; authenticated screens are `/{locale}/manager`,
`/{locale}/manager/menu`, and `/{locale}/manager/orders`. Password recovery
pages are available under each locale at `/{locale}/account/forgot-password`,
`/{locale}/account/reset-password`, `/{locale}/manager/forgot-password`, and
`/{locale}/manager/reset-password`. Replace `{locale}` with `en` or `fr`.
Create manager credentials with `php backend/artisan foodie:manager`; the app
does not ship with preset credentials.

`app/[locale]/layout.tsx` validates the locale, loads the matching message
dictionary, and wraps the app providers. Shared components, Redux state, API
clients, and tests are under `src/`; translations are under `messages/`.

After the backend schema is migrated and the demo seeder is run, the customer
menu displays the sample meals and images. When no AI provider is configured
on the Laravel server, both assistant panels show an explicit
provider-configuration message.
