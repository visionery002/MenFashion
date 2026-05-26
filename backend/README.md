# Habesha Thread — Backend

Express + Supabase backend for the storefront. MVP scope: products, cart, fake checkout.

## Setup

1. **Install deps**
   ```bash
   cd backend
   npm install
   ```

2. **Create Supabase project** at https://supabase.com, then in the SQL editor paste and run `db/schema.sql`.

3. **Configure env**
   ```bash
   cp .env.example .env
   ```
   Fill in:
   - `SUPABASE_URL` — your project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — Project Settings → API → `service_role` key (server-only, never expose to frontend)
   - `FRONTEND_ORIGIN` — origin of the static site, e.g. `http://localhost:5500` (VS Code Live Server default), `http://127.0.0.1:5500`, or comma-separated list

4. **Seed catalog**
   ```bash
   npm run seed
   ```

5. **Start**
   ```bash
   npm run dev
   ```
   API at `http://localhost:3000/api`.

6. **Frontend** — serve the parent `Ecommerce/` folder over a static server (Live Server, `python -m http.server`, etc.). If the API runs anywhere other than `http://localhost:3000`, set it in HTML before `api.js`:
   ```html
   <script>window.HT_API_BASE = 'https://your-api.example.com/api'</script>
   ```

## Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | Healthcheck |
| GET | `/api/products` | Filters: `collection`, `category`, `featured`, `search`, `limit`, `offset` |
| GET | `/api/products/search?q=` | Powers the search overlay |
| GET | `/api/products/:slug` | Single product with sizes + images |
| POST | `/api/cart` | Creates empty cart, returns `cart_id` |
| GET | `/api/cart/:id` | Cart with hydrated items |
| POST | `/api/cart/:id/items` | `{ product_slug, size_label, qty }` |
| PATCH | `/api/cart/:id/items/:itemId` | `{ qty }` (0 = delete) |
| DELETE | `/api/cart/:id/items/:itemId` | Remove line |
| POST | `/api/checkout` | `{ cart_id, customer, shipping_address }` → pending order |
| POST | `/api/checkout/:orderNo/confirm-fake-payment` | Marks paid, decrements stock |
| GET | `/api/orders/:orderNo?email=` | Order detail |

## Flow

`collection.html` / `product.html` → add to bag → cart drawer → `checkout.html` (shipping) → `payment.html` (fake card) → `confirmation.html`.

Cart id is stored in `localStorage` (`habesha_thread_cart_id`); cleared on successful payment.

## Notes

- Prices are recalculated server-side at checkout — client prices are not trusted.
- Stock is decremented atomically inside the `confirm_fake_payment` Postgres function.
- Service-role key bypasses RLS — keep it server-only.
- Buttons in `index.html` use product ids (`gonder-set`, `axum-tunic`, `lasta-blazer`) that aren't in the seed; add them to `db/seed.js` if you want them clickable.
