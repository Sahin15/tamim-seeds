# Tamim Seeds — System Architecture

**Status:** Planning baseline  
**Constraint:** Modular monolith. No microservices in v1.

---

## 1. Why this architecture

Nur International needs a production shop, not a distributed platform. Catalogue, cart, orders, and admin analytics share one domain and one team.

**Chosen shape:** one Node.js/Express API (modular monolith) + two Vite SPAs (storefront, admin) + MongoDB Atlas.

**Rejected:**

| Option | Why not now |
|---|---|
| Next.js / Remix SSR | Stack is locked to Vite + React + JavaScript. SEO is solved with prerender + meta, not a framework swap. |
| Microservices (order-service, catalog-service) | Operational cost (PM2 processes, Nginx upstreams, distributed transactions) without traffic that needs it. |
| Monorepo tool (Nx, Turborepo) | Extra toolchain. A single Git repo with `apps/` folders is enough. |
| GraphQL | REST + TanStack Query is simpler for this CRUD-heavy domain. |
| Server-rendered Express + Handlebars | Would fight the specified React stack. |

---

## 2. High-level system

```
                    ┌─────────────────┐
                    │  GitHub Actions │  lint, test, build, deploy
                    └────────┬────────┘
                             │
                             ▼
┌──────────┐    HTTPS     ┌──────────┐     JWT / cookie      ┌─────────────┐
│ Browser  │─────────────▶│  Nginx   │──────────────────────▶│ Express API │
│ storefront│             │  :443    │                       │  :PORT      │
│ + admin  │◀─────────────│ static + │◀──────────────────────│ modules     │
└──────────┘   assets     │ reverse  │     JSON              └──────┬──────┘
                          │ proxy    │                              │
                          └──────────┘                              │ Mongoose
                                 │                                  ▼
                                 │                         ┌────────────────┐
                                 │                         │ MongoDB Atlas  │
                                 │                         └────────────────┘
                                 │                                  ▲
                          /uploads only                    │ Razorpay webhooks
                          if local (discouraged)           │ (public /api/payments/webhook)
                                                           ▼
                                                    ┌─────────────┐
                                                    │ Razorpay    │
                                                    │ Cloudinary  │
                                                    │ SMTP        │
                                                    └─────────────┘
```

Nginx terminates TLS, serves built SPAs, and proxies `/api` to Node. PM2 keeps the API process alive and can run a second process for the order-expiry worker **or** a cron inside the same Node process (prefer **one API process + node-cron** until jobs get heavy).

---

## 3. Process and deploy topology

**Target runtime (as specified):** Linux VPS, Nginx, PM2, GitHub, GitHub Actions.

**Port binding:** Express listens on `0.0.0.0` and `process.env.PORT` so the same code can run on a VPS or a PaaS (e.g. Render) without rewrite.

**Filesystem:** Treat local disk as **ephemeral**. Product images and banners go to **Cloudinary** (or S3-compatible). Do not store catalogue media on the VPS disk even if Nginx can serve `/uploads`. Restarts, disk fills, and future host moves would lose media.

**One application per concern:**

- `backend/` — Node process (PM2).
- `frontend/` — static files from Vite build (storefront + lazy-loaded `/admin` chunk).

Nginx maps:

| Location | Target |
|---|---|
| `/` & `/admin` | `frontend` dist (SPA fallback to `index.html`) |
| `/api` | `http://127.0.0.1:$PORT` |
| `/assets` hashed | long cache, immutable |

SPA fallback: `try_files` to `index.html`.

---

## 4. Frontend architecture

### 4.1 Storefront & Lazy-Loaded Admin in One Frontend

**Reasoning:** Admin UI, auth, and bundle size should not ship eagerly to farmers. Admin lives inside `frontend/src/admin/` and is code-split via `React.lazy()` on `/admin/*` routes, while SEO tooling applies only to the storefront.

### 4.2 Storefront (`frontend/src/`)

| Layer | Library | Role |
|---|---|---|
| UI | React 18, Vite, JS | Views |
| Routing | React Router 6 | Pages, nested layouts |
| Server state | TanStack Query | Products, cart, orders |
| Client state | Zustand | UI chrome, guest cart, session flags |
| Forms | React Hook Form + Zod | Auth, checkout, profile |
| HTTP | Axios | API client, interceptors |
| Motion | Framer Motion | Tasteful page/section motion, not every pixel |
| Icons | Lucide | Consistent stroke icons |

**State split (important):**

- **TanStack Query** owns anything that is on the server or must refetch (products, cart when logged in, orders).
- **Zustand** owns ephemeral UI and **guest cart** only.
- Do not put the logged-in cart solely in Zustand; it will drift from stock.

**Route map (logical):**

- `/` home  
- `/category/:slug`  
- `/product/:slug`  
- `/search`  
- `/cart`  
- `/checkout` (auth required)  
- `/account/*` (profile, addresses, orders, wishlist)  
- `/order/:id`  
- `/login`, `/register`  
- Legal: `/privacy`, `/terms`, `/shipping`, `/refunds`

### 4.3 Admin (`frontend/src/admin/`)

Same stack, no Framer-heavy marketing, lazy-loaded in a separate chunk. Dense tables, filters, forms.

- `/admin/login`
- `/admin` dashboard
- Resources: products, variants, inventory, categories, orders, customers, coupons, banners, reviews, settings

Route guard: JWT with `role === 'admin'`. API is the real security boundary; UI guards are UX only.

### 4.4 SEO strategy without leaving Vite

**Problem:** A Vite SPA ships an empty HTML shell; Google and social crawlers may not execute JS reliably.

**Chosen approach (incremental):**

1. **Every public document** sets `title`, `meta description`, canonical, and Open Graph via a small `react-helmet-async` (or equivalent) layer.
2. **Build-time prerender** of high-value routes: home, category list, each active category, each active product. Implemented later with a prerender plugin or a post-build crawl against a preview server. Output is static HTML per path Nginx can serve.
3. **`sitemap.xml` and `robots.txt`** generated by the API or a build script from live slugs.
4. **JSON-LD** on product and home.

**Not chosen:** full SSR. It would force a Node render farm in front of React and fight the Vite SPA deploy model. Prerender is enough for a catalogue of hundreds of SKUs.

**SSR escape hatch:** If prerender + hydration proves insufficient, add a thin Express renderer only for `/product/*` and `/category/*`. Do not rewrite the app to Next.js unless the stack decision is explicitly reopened.

### 4.5 Mobile-first

- Tailwind default screens; design in `sm` first.
- Touch targets ≥ 44px on cart and checkout.
- Images: Cloudinary transforms (`w_`, `q_auto`, `f_auto`) rather than shipping 4K assets.

---

## 5. Backend architecture (modular monolith)

Express is organised by **domain module**, not by a dump of `routes/`, `controllers/`, `models/` at the top level (those folders explode). Each module owns routes, controller, service, validation, and Mongoose model.

```
backend/src/
  app.js                 # express app, helmet, cors, json
  server.js              # listen 0.0.0.0:PORT
  config/
  middleware/            # auth, error, rateLimit, validate
  modules/
    auth/
    users/
    addresses/
    categories/
    products/
    variants/
    inventory/
    cart/
    wishlist/
    orders/
    payments/
    coupons/
    reviews/
    banners/
    notifications/
    settings/
    analytics/
  jobs/                  # expire pending orders
  utils/
```

**Dependency rule:** modules call other modules only through **services**, never by importing another module’s Mongoose model ad hoc from a controller. Cross-cutting reads (e.g. order create needs product + coupon + inventory) go through those services. This keeps a future extract possible without pretending we have microservices today.

**Validation:** Zod on the edge of every write endpoint. Mongoose remains the persistence schema; Zod is the HTTP contract. Do not let Mongoose “sort of” validate bodies.

**Errors:** A single `AppError` + error middleware. Clients receive `{ error: { code, message, details? } }`. No stack traces in production.

---

## 6. Auth architecture

- **Customers and admins** share the User collection with `role`.
- **Access token:** JWT, 15 minutes, sent as `Authorization: Bearer` (SPA-friendly).
- **Refresh token:** longer-lived, **httpOnly secure cookie**, rotated on use, stored hashed in DB (or a `RefreshToken` subdocument/collection).
- Passwords: bcrypt cost ≥ 12.
- Admin login is a separate route and should be **rate-limited more tightly**.

**Why not cookie-only access tokens:** Two SPAs on paths `/` and `/admin` on the same origin can share cookies; if later admin moves to a subdomain, Bearer access tokens stay simple. Refresh stays cookie-bound to reduce XSS theft of long-lived credentials.

XSS still matters: sanitize any rich text; never eval user HTML unsafely.

---

## 7. Payment architecture

**Provider:** Razorpay (India: UPI, cards, netbanking, wallets).

Flow:

1. API creates Order `pending_payment` and Razorpay order (`receipt` = our order number).
2. Web checkout uses Razorpay Checkout.js (storefront only).
3. **Webhook** `payment.captured` is the source of truth.
4. Client `verify` endpoint is a convenience for UX; it must be **idempotent** and signature-checked.

Never trust client-paid amounts. Amount is taken from the server-side order.

Refunds: admin-initiated via Razorpay refund API; order status `refunded` / `partially_refunded`. Implement in the payments module after capture works.

---

## 8. Data architecture

See `DATABASE-DESIGN.md`.

- MongoDB Atlas, one cluster, one database `tamimseeds`.
- Indexes on slug, SKU, text search, order number, user+status.
- Embed **order line snapshots**; reference products for catalogue.
- Cart and wishlist are **per-user documents**, not arrays on User (document growth).

---

## 9. Caching

v1:

- HTTP Cache-Control on public GETs for categories/products: short `max-age` (e.g. 60s) plus ETag optional.
- TanStack Query `staleTime` for listing pages.
- No Redis until we measure. Atlas and a single Node process are enough.

If homepage banners and featured products become hot, add in-process memory cache (lru) with TTL before introducing Redis.

---

## 10. Observability

- Structured request logs (pino or morgan json).
- Unhandled rejection logging.
- PM2 plus Nginx access logs.
- Optional later: Sentry (frontend + API).

Health: `GET /api/health` → `{ status, db, timestamp }` without auth.

---

## 11. CI/CD

GitHub Actions:

1. `lint` + `test` on PR (API unit tests for money math, coupon, stock; ESLint on frontends).
2. On `main`: build web + admin, deploy via SSH (`rsync` dist + `pm2 reload`) **or** container later.
3. Secrets in GitHub Environments: `MONGODB_URI`, `JWT_SECRET`, `RAZORPAY_*`, `CLOUDINARY_*`, `SMTP_*`.

Do not deploy from laptops as the happy path.

---

## 12. Folder structure (repository)

```
tamimseeds/
  docs/                          # planning & audit documentation
  backend/                       # Express API (modular monolith)
    package.json
    src/
    tests/                       # verification scripts (verify-phase0..3.mjs)
  frontend/                      # Vite + React SPA (storefront + lazy admin)
    package.json
    index.html
    public/
    scripts/                     # dev helpers (free-port.mjs)
    src/
      app/                       # router (storefront + lazy /admin/*)
      admin/                     # lazy-loaded admin dashboard & auth store
      pages/
      components/                # layout & UI primitives
      lib/                       # axios, query, utils
      stores/                    # zustand
      data/
  package.json                   # root shortcut scripts
  README.md
```

**Frontend feature folders** (`features/catalog`, `features/cart`) over a global `components/` dump. Shared primitives (Button, Field, Price) live in `components/ui`.

**No application code in this planning phase.** This tree is the intended shape when implementation starts.

---

## 13. Scalability envelope

Designed for:

- 10k+ registered users.
- Hundreds to low thousands of SKUs.
- Seasonal spikes (sowing windows).

Not designed for:

- Multi-region active-active.
- Flash sales at marketplace scale.

Scale-up path (only when needed): horizontal PM2 instances behind Nginx, Redis for rate-limit/session, Cloudinary already offloads images, Atlas vertical then read replica for reporting.

---

## 14. Security placement

Details in `SECURITY.md`. Architecture-level: TLS at Nginx, secrets in env, helmet, CORS allowlist of storefront + admin origins, webhook signature verify, admin rate limits, no public listing of PII.

---

## 15. Maintainability

- Modules named after domain language (Order, not `txn`).
- Zod schemas can later generate OpenAPI; until then `API-SPEC.md` is the contract.
- Indexes and money in integer paise documented so new engineers do not store `1.1 + 2.2` floats.
