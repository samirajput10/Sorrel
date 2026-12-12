# Sorrel — storefront and admin

A complete e-commerce site, with an admin dashboard at `/admin`, for **Sorrel**, a fictional homeware brand selling ceramics, glass, lighting and objects. It is built with the Next.js App Router, React Server Components, TypeScript and Tailwind CSS v4.

## Quick start

```bash
cp .env.example .env.local      # then set AUTH_SECRET (openssl rand -base64 32)
npm install
npm run create-admin -- --email you@example.com --name "Your Name"   # first administrator
npm run dev                     # http://localhost:3000, admin at /admin
```

Production build:

```bash
npm run build && npm start
```

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `AUTH_SECRET` | Production | HMAC key for signing session cookies. In development a random key is generated per server start if this is unset, which signs everyone out on restart. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Absolute base URL for canonical links, the sitemap and Open Graph tags. |
| `MONGODB_URI` / `MONGODB_DB` | Optional | Stores products, categories, stock movements, users, orders, subscribers and messages in MongoDB (indexes are created on first connect). If unset, they go in a JSON file at `DATA_DIR/db.json`, which suits local development and single-instance hosting only. |
| `STORE_TIMEZONE` | Recommended | IANA timezone for "today", daily/monthly reports and date filters. Default `America/New_York`. |
| `DATA_DIR` | Optional | Directory for the file store and uploaded images (`uploads/`). Default `.data`. Must be persistent storage in production. |
| `UPLOAD_MAX_MB` | Optional | Largest image upload accepted. Default 8. |
| `ADMIN_SESSION_HOURS` | Optional | Staff must sign in again after this many hours. Default 12. |

None of these are exposed to the browser except `NEXT_PUBLIC_SITE_URL`.

### Creating the first administrator

```bash
npm run create-admin -- --email you@example.com --name "Your Name"
```

You are prompted for a password (at least 12 characters, with a letter and a number), or pass `--password` for non-interactive use. If the email already has a customer account it is promoted to administrator and keeps its password. The script uses the same `MONGODB_URI` / `DATA_DIR` settings as the app (read from the environment, `.env.local` or `.env`). After that, add more staff from **Admin → Team**.

## What's included

| Area | Details |
| --- | --- |
| Home | Hero, category tiles, best sellers, lighting promo, new arrivals, shop the look, brand values, testimonials, newsletter (returns a real promo code). |
| Shop | `/shop` and `/shop/[category]`, plus search, category, price range, in-stock and on-sale filters. Sorting by featured, best selling, newest, price and rating, with pagination. All filter state lives in the URL, so results can be shared and bookmarked, and the back button works. |
| Product | Gallery with thumbnails, hover zoom, a mobile swipe carousel and a full-screen zoom/pan lightbox. Colour and size variants with per-variant stock and pricing, quantity, add to bag, wishlist and a sticky mobile buy bar. Also details, care and shipping accordions, reviews with a rating breakdown, related products and recently viewed. |
| Cart | Slide-out drawer and `/cart` page. Quantity updates, remove with undo, free-shipping progress, promo codes (`WELCOME10`). Saved to `localStorage` and synced across tabs. |
| Checkout | Contact, address (country-aware postcode and region rules), delivery method and payment. Validation runs on the client and again on the server, and the server re-prices every line and re-checks stock. Ends on an order confirmation page. |
| Accounts | Register, sign in and sign out (scrypt password hashes, signed HTTP-only cookies, rate limiting, safe `?next=` redirects). The dashboard shows order history, profile, saved items and recently viewed. |
| Content | Gift guide, about, contact form, and help articles: shipping & returns, FAQ (with FAQPage JSON-LD), care, privacy and terms. |
| SEO | Per-page metadata, Open Graph image, Product, Breadcrumb and Organization JSON-LD, `sitemap.xml`, `robots.txt`, web manifest, and real 404 status codes for unknown slugs (`src/proxy.ts`). |

## Admin dashboard (`/admin`)

| Section | Details |
| --- | --- |
| Dashboard | All-time revenue; today vs yesterday, this month vs last month (with % change); orders by status; products, low-stock alerts and customers. Period picker (today, 7/30 days, this/last month, this year, custom range) drives daily sales, order statistics, best sellers and revenue by category. Monthly trend vs last year and yearly revenue. |
| Orders | Search (number, email, name), filter by status, payment status, method and date; bulk status update; CSV export. Detail page with items, totals, timeline, status changes, cancel (optional restock), refunds (full or partial, per-item restock), mark paid (pay on delivery), tracking and internal notes. Every change is recorded in the order history. |
| Products | Search, filter (category, status, availability, featured), sort (date, name, price, stock); bulk publish / draft / feature / move to category / delete. Editor with pricing (regular + sale), category, brand, SKU, tags, status, featured, colour and size variants, per-variant stock, low-stock threshold and multiple images (drag and drop, preview, validation, reorder, primary image, alt text, per-colour images). |
| Categories | Create, edit (image, copy, URL handle), reorder, product counts. A category with products can only be deleted after choosing where to move them. |
| Inventory | Every variant with low / sold-out alerts; add, remove or set stock with a reason; full stock history (orders, cancellations, refunds, manual changes, who and when). |
| Customers | Search and sort; registration date, order count, spend; detail page with order history. |
| Sales & reports | Daily, monthly and custom-range reports: gross sales, discounts, refunds, net sales, shipping, net revenue, orders, units, AOV, comparison with the previous period, best sellers, category breakdown. CSV and PDF export. |
| Team | Add staff or administrators, change roles, reset passwords, remove access. |

**How revenue is counted.** An order counts as a sale when it is not cancelled and payment was received (card orders at checkout; pay-on-delivery orders when delivered or marked paid), on the day of payment in the store timezone. Gross sales are merchandise before discounts; refunds are subtracted on the day they are issued; net revenue = gross − discounts − refunds + shipping. Unpaid pay-on-delivery orders are shown separately as "awaiting payment".

**Roles.** *Staff* can run day-to-day operations. *Administrators* can also delete products and categories, issue refunds and manage the team. Every admin page, server action and API route checks the session, role and permission on the server; `src/proxy.ts` only adds a convenience redirect and `noindex`/`no-store` headers.

**Stock.** Checkout reserves stock with a conditional atomic update per variant (`stock.<variant> >= qty`), so concurrent orders can't oversell; a failed order rolls back what it reserved. Cancelling or refunding with "restock" puts items back exactly once per unit.

**Images.** Uploads are checked by content (not file name), re-encoded to WebP with `sharp` (max 2400 px, metadata stripped), named by content hash and stored under `DATA_DIR/uploads`, served from `/media/…` with immutable caching. The database stores only URLs, sizes and alt text. Files no longer referenced by any product or category are deleted. To use S3 or another object store, implement the `MediaStorage` interface in `src/lib/server/data/media.ts`.

### Payments

This is a demo store, so **no payment provider is connected**:

- **Card** payments run in test mode. Use `4242 4242 4242 4242`, any future expiry date and any CVC. Numbers are checked with Luhn and brand rules, and only the brand and last four digits are stored.
- **Pay on delivery** records an order as payment pending.

To take real payments, swap the card branch of `placeOrder` in `src/actions/checkout.ts` for your provider's server SDK (for example a Stripe PaymentIntent).

## Architecture

```
src/
  app/            routes (Server Components by default)
  actions/        server actions: auth, checkout, newsletter, contact; admin/* for the dashboard
  components/     ui/ layout/ product/ cart/ shop/ checkout/ search/ account/ ...
  lib/catalog/    product data, search, filtering, sorting (server-side)
  lib/client/     tiny external stores: cart, wishlist, recently viewed, toasts
  lib/server/     db adapters (file | MongoDB), sessions, auth/RBAC, rate limiting,
                  data/ (products, categories, orders, inventory, users, analytics, media)
  app/admin/      admin login and the (panel) route group
  proxy.ts        404 status for unknown slugs; admin noindex/no-store headers
scripts/create-admin.mjs  create or promote an administrator
scripts/render/   Blender pipeline that generates every product and scene image
```

### Performance notes

- **Cache Components / Partial Prerendering.** Every catalogue, product, category and content page is prerendered at build time. Only session-dependent parts (account, checkout prefill, order lookup) stream at request time inside `<Suspense>`.
- **Lean client JavaScript.** The catalogue is never bundled into client JavaScript. Search suggestions, the wishlist and recently viewed lazily fetch a static `/api/products` index. The cart drawer and search dialog are code-split and only load on first use (they are warmed during idle time).
- **Images.** All images go through `next/image` with AVIF/WebP, responsive `sizes`, lazy loading below the fold, and `preload` for the LCP image. `/images/*` is served with immutable cache headers. A product card's secondary hover image only loads on pointer hover.
- **Fonts.** Fonts are self-hosted with `next/font`: Fraunces for display and Hanken Grotesk for text.

### Product imagery

All product photos and lifestyle scenes are 3D renders made for this project. They are procedural models, materials and lighting created in Blender (Cycles) with `scripts/render/`:

```bash
python -m venv .venv && .venv/bin/pip install bpy pillow
.venv/bin/python scripts/render/render_products.py --out renders --pass all
.venv/bin/python scripts/render/render_scenes.py --out scenes
.venv/bin/python scripts/render/export_images.py renders scenes public/images
```

## Notes and limits

- The JSON file store is not safe across multiple server instances. Set `MONGODB_URI` for any multi-instance deployment.
- Rate limiting is in memory and per process. Behind a load balancer, move it to a shared store such as Redis.
- Uploaded images are stored on the local disk (`DATA_DIR/uploads`). Hosts with ephemeral filesystems (most serverless platforms) need a persistent volume or an object-storage `MediaStorage` implementation.
- Seeded products have demo ratings, reviews and "popularity" values used for storefront sorting; the admin's sales figures use real orders only.
- Cancelling a paid order refunds it in the order record and removes it from sales; no money is moved because no payment provider is connected.
- Wishlist and recently viewed are stored per device (`localStorage`). They are not synced to the account.
