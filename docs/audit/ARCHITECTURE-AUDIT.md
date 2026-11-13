# Architecture Audit

## 1. Repository layout

```
tamimseeds/
  frontend/       Vite + React 18 storefront SPA        :5173
  admin/          Vite + React 18 ops console SPA       :5174
  backend/        Express 5 modular monolith + Mongoose :4000
  docs/           Planning docs + docs/audit (this set)
  scripts/        free-port.mjs (Windows dev helper)
  package.json    dev:frontend / dev:admin / dev:backend / seed
```

No monorepo tool. Three independent `package.json` files. For a small team this is the right level of tooling.

## 2. System map

```
                    ┌──────────────────────────┐
 Customer  ───────▶ │ frontend SPA  :5173      │
                    │ React Router · TanStack  │
                    │ Query · Zustand · RHF+Zod│
                    └───────────┬──────────────┘
                                │ /api/v1 (Vite proxy → 127.0.0.1:4000)
                                │ Bearer access JWT + httpOnly refresh cookie
                    ┌───────────▼──────────────┐
 Admin     ───────▶ │ Express API  :4000       │ ◀─── admin SPA :5174
                    │ helmet · cors · morgan   │
                    │ cookie-parser · rate-lim │
                    │ Zod validate · AppError  │
                    └───────────┬──────────────┘
                                │ Mongoose 8
                    ┌───────────▼──────────────┐
                    │ MongoDB                  │
                    │ memory (standalone) dev  │
                    │ Atlas intended for prod  │
                    └──────────────────────────┘

 Also served by the API:  GET /demo/*  → backend/public/demo (static demo media)

 External integrations
   Razorpay ...... code present, PAYMENT_MOCK=true, NOT live
   Cloudinary .... dependency installed, NEVER imported
   Nodemailer .... dependency installed, NEVER imported
   SMS / WhatsApp  not present
   Courier ....... not present
   Analytics ..... not present
```

**Every external integration is currently inert.** The only live external surface is the browser.

## 3. Backend module inventory

| Module | Model(s) | Public routes | Admin routes |
|---|---|---|---|
| `auth` | — | register, login, admin/login, refresh, logout, me, me/password | — |
| `users` | User, RefreshToken | — | customers list/patch |
| `categories` | Category | list, by slug | CRUD |
| `products` | Product, ProductVariant | list, by slug, search | list, create, patch, variants create/patch |
| `inventory` | Inventory | — | list (+`lowStock`), patch by variant |
| `cart` | Cart | get, items CRUD, coupon add/remove, merge | — |
| `addresses` | Address | full CRUD + set default | — |
| `wishlist` | Wishlist | get, add, remove | — |
| `orders` | Order, Counter | create, list, detail, cancel, track | list, detail, status, refund |
| `payments` | Payment | verify, webhook | — |
| `coupons` | Coupon | (via cart + `/active-offers`) | generic CRUD |
| `banners` | Banner | list by placement | generic CRUD |
| `content` | BlogPost, CropGuide, Testimonial, ContactMessage | blog, crop-guide, testimonials, contact | generic CRUD |
| `reviews` | Review | product reviews, submit | list, moderate |
| `notifications` | Notification | list, mark read | — |
| `settings` | StoreSettings | storefront-config, active-offers | get, patch |
| `landing` | LandingPage | get campaign page | get, put |

**Assessment: GOOD.** Boundaries follow the business domain, not technical layering. `catalog.service.js` is the only shared service, and it is the right one to share.

## 4. Mounting order (`backend/src/app.js`)

```js
api.use('/', contentRouter)          // mounted at root — catch-all-ish
api.use('/landing-page', landingRouter)
api.use('/admin/categories', adminCategoriesRouter)
api.use('/admin/products',   adminProductsRouter)
api.use('/admin/inventory',  adminInventoryRouter)
api.use('/admin/orders',     adminOrdersRouter)
api.use('/admin/landing-page', adminLandingRouter)
api.use('/admin', adminContentRouter)   // must stay last
```

`contentRouter` at `/` and `adminContentRouter` at `/admin` are both broad mounts. They work today because the specific `/admin/*` routers are registered first, but the ordering is **load-bearing and undocumented**. A future insertion above line `api.use('/admin', adminContentRouter)` is safe; one below it is silently shadowed.

**Finding (Low):** add a comment marking the ordering constraint.

## 5. Authentication flow

```
register / login
  └─ verify credentials (bcrypt via user.comparePassword)
  └─ role gate: /auth/login requires role=customer
  │              /auth/admin/login requires role=admin      ← GOOD, separate surfaces
  └─ access JWT   { sub, role }, 15m, returned in body
  └─ refresh token 48 random bytes
       · stored SHA-256 hashed          ← GOOD
       · TTL index on expiresAt          ← GOOD
       · httpOnly cookie, path=/api/v1/auth
       · secure + sameSite=strict in production
       · DELETED and reissued on every /refresh  ← rotation, GOOD

requireAuth
  └─ Bearer token → jwt.verify → User.findById → status must be 'active'
```

**Assessment: GOOD**, with two caveats:
- `requireAuth` hits the database on **every authenticated request** (`User.findById`). Correct for instant blocking, but it is the hottest query in the system and should be watched.
- The access token is persisted to `localStorage` by `frontend/src/stores/auth.js`. See [`SECURITY-AUDIT.md`](./SECURITY-AUDIT.md).

## 6. Authorization flow

Two roles only: `customer`, `admin` (`config/constants.js`). `requireAdmin` checks `req.user.role !== 'admin'`.

There is **no granular permission model** — an "operations" employee who should only ship orders has the same power as an owner who can change prices and refund money. Acceptable today; a real risk once more than one person uses the admin panel.

## 7. Checkout → payment → order flow (as built)

```
POST /orders
  ├─ verify address belongs to user            ✅
  ├─ enrichCart() → server-authoritative pricing ✅
  ├─ per-line availability check                ⚠️  check-only, NO reservation
  ├─ nextOrderNumber() via Counter              ✅ atomic
  ├─ Order{status: pending_payment} snapshot    ✅
  └─ Payment{status: created}
        razorpayOrderId = PAYMENT_MOCK
            ? mock_order_<orderId>
            : rzp_pending_<orderId>             ❌ never a real Razorpay order

POST /payments/verify   (auth, owner-checked ✅)
  ├─ mock → finalizePaidOrder()
  └─ live → HMAC-SHA256(orderId|paymentId, KEY_SECRET) compare  ✅ correct algorithm

POST /payments/webhook  (NO auth, NO signature, NO raw body)  ❌ CRITICAL

finalizePaidOrder()  [mongoose transaction]
  ├─ idempotency: returns early if status already paid/…/delivered  ✅
  ├─ payment.status = captured
  ├─ inventory decrement, throws if short                ⚠️ after money is taken
  ├─ coupon usedCount++                                  ✅
  ├─ order.status = paid + history
  ├─ clear cart
  └─ in-app notification
```

**Two architectural defects:**

1. **No Razorpay order is ever created.** In live mode `razorpayOrderId` is a fabricated string, so Razorpay Checkout cannot be opened and the webhook can never match a real event. The `razorpay` SDK is installed but never instantiated.
2. **Capture is the first point where stock is committed**, and it is allowed to fail. Reservation must move to order creation.

## 8. Inventory flow

```
Inventory { variantId(unique), onHand, reserved(default 0), lowStockThreshold }
available = onHand - reserved         ← computed in 8 call sites

WRITES to reserved:  none anywhere in the codebase
WRITES to onHand:    seed, admin PATCH /admin/inventory/:variantId,
                     finalizePaidOrder decrement
```

`reserved` is a field the whole system reads and nothing maintains. See [`INVENTORY-AUDIT.md`](./INVENTORY-AUDIT.md).

## 9. Delivery flow

Does not exist. Shipping is a flat fee from `StoreSettings.shipping` with a free-above threshold. `order.tracking` is a free-text `{carrier, awb, url}` object set manually by an admin button that generates `AWB${Date.now()}`.

## 10. Frontend architecture

| Concern | Implementation | Assessment |
|---|---|---|
| Routing | React Router 6, all routes eager | No code-splitting — **Medium** |
| Server state | TanStack Query, `staleTime: 60s`, `retry: 1` | Sensible |
| Client state | Zustand + `persist` — cart, wishlist, auth, UI toast | Cart/wishlist local-only — **Medium** |
| Forms | React Hook Form + Zod on auth only | Checkout address form is unvalidated — **High** |
| HTTP | Axios instance with request/response interceptors, 401 → refresh → retry | **Good** |
| Styling | Tailwind 4 with `@theme` design tokens | **Good**, consistent |
| Head tags | `react-helmet-async`, title + description only | **Critical** for SEO |

The admin SPA is a **single 1,400-line `App.jsx`**. It works and is readable, but every page re-renders in one module and it will become a merge-conflict hotspot. Splitting it is a maintainability improvement, not a correctness one.

## 11. Configuration & deployment

- `backend/src/config/env.js` validates all env vars with Zod at boot and **fails fast**. **GOOD.**
- `backend/.env.example` is present and complete. **GOOD.**
- `backend/.env` is committed to the working tree with a real admin password. Local-only today, but it must never reach a shared remote — confirm `.gitignore` coverage before the first push.
- Server binds `0.0.0.0:$PORT`. **GOOD** for container/PaaS deploys.
- `MONGODB_URI=memory` triggers `mongodb-memory-server`; **all data is lost on every restart**, and the seed re-runs on boot in non-production.
- No Dockerfile, no `render.yaml`, no CI workflow, no process manager config.

## 12. Cross-cutting gaps

| Concern | Status |
|---|---|
| Error handling | Centralised `errorHandler`, masks 5xx messages in production — **GOOD** |
| Logging | `morgan` HTTP logs + `console.error`. No structured logs, no request id, no error tracker |
| Health check | `GET /api/health` returns a hardcoded `db: 'up'` — **does not actually probe Mongo** |
| Background jobs | One `node-cron` job cancelling stale `pending_payment` orders after 1h — **GOOD**, but it never releases reservations (because there are none) |
| Tests | None |
| API docs | `docs/API-SPEC.md` exists but predates several endpoints |

## 13. Architectural recommendations

**Do change:**
1. Create real Razorpay orders server-side; stop fabricating `razorpayOrderId`.
2. Introduce a reservation step at order creation and release it on cancel/expiry.
3. Add a `ShippingProvider` interface (`quote`, `serviceable`, `createShipment`, `track`) so Shiprocket/Delhivery/Bluedart are swappable without touching order code.
4. Add an `orderTransitions` map and enforce it in the admin status route.
5. Make `/api/health` actually ping Mongo.

**Do not change:**
- The modular monolith shape.
- The paise-integer money model.
- The cart enrichment pattern.
- The refresh-token design.
- The Zod-validate middleware contract.
