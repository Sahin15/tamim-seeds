# Tamim Seeds — Executive Audit

**Product:** Tamim Seeds (A Nur International Product)
**Stack:** MERN (Express 5 + Mongoose 8 + React 18 + Vite 6), JavaScript only
**Audit type:** Read-only inspection. No production behaviour was changed.
**Apps audited:** `frontend/` (storefront), `admin/` (ops console), `backend/` (API)

---

## 1. Verdict

The platform is a **well-structured, genuinely working commerce foundation** — not a template, not a toy. A customer can browse, add to cart, register/login (with guest-cart merge), address, checkout, pay (mock), and track an order. An admin can manage catalogue, pricing, stock, coupons, orders, content, and a campaign landing page.

It is **not yet production-ready for real money**. The blocking issues are concentrated in one area: **payment capture and inventory correctness**. Three of them are severe enough to cause financial loss or oversell on day one.

| Dimension | State |
|---|---|
| Domain modelling & module boundaries | Strong |
| Customer-facing UX shell | Strong |
| Admin operational coverage | Good, improving |
| Payment integrity | **Critical gaps** |
| Inventory integrity | **Critical gaps** |
| Security | Mixed — good auth core, unsafe webhook + admin mass-assignment |
| SEO | Weak |
| Performance at scale | Weak (N+1, unbounded queries, no code-splitting) |
| Production readiness | Not ready (no tests, logging, CI, email) |

---

## 2. What is already strong (preserve these)

These are **good** and should not be rewritten:

1. **Modular monolith layout.** `backend/src/modules/<domain>/` with model + routes per domain. Correct call for this team size.
2. **Money in paise, integers throughout.** No float arithmetic on money in the backend.
3. **Server-authoritative pricing.** `enrichCart()` in `backend/src/modules/cart/cart.routes.js` recomputes subtotal, discount, shipping and tax from the database. The client cannot set a price.
4. **Order snapshotting.** `order.items[]` stores name, pack, unit price and line total at purchase time, so later catalogue edits do not rewrite history.
5. **Auth core.** Refresh tokens are random 48-byte values, **SHA-256 hashed at rest**, stored with a TTL index, **rotated on every refresh**, and delivered as `httpOnly` cookies scoped to `path=/api/v1/auth`. Access tokens are short-lived (15m). This is above-average for a project at this stage.
6. **Zod validation strips unknown keys.** `middleware/validate.js` reassigns `req.body = parsed.data`, which neutralises mass-assignment on every route that uses it — including review `status` injection.
7. **Ownership checks on customer resources.** Orders, addresses, cart, wishlist and notifications all query with `userId: req.user._id`. No IDOR found on customer endpoints.
8. **Review integrity.** A review requires a **delivered order containing that product**, and a unique `(productId, userId)` index prevents duplicates.
9. **Coupon validation is server-side and now strict** (dates, min subtotal, usage limit, per-user limit, product scoping).
10. **Landing page CMS.** `backend/src/modules/landing/` is the cleanest admin surface in the codebase — fully field-driven, publishable, previewable.

---

## 3. Critical problems (fix before any real payment)

### C1 — Payment capture cannot succeed on a standalone MongoDB
`finalizePaidOrder()` (`backend/src/modules/orders/order.routes.js`) wraps capture in a Mongoose **transaction**. Transactions require a replica set. The current local config uses `MONGODB_URI=memory` → `MongoMemoryServer.create()`, which is **standalone**.

**Verified during this audit:**
```
TRANSACTIONS_SUPPORTED: NO -> Transaction numbers are only allowed on a replica set member or mongos
```
Every call to `POST /payments/verify` and the webhook path therefore throws. This also breaks any production deployment pointed at a standalone `mongod`. Atlas is a replica set, so Atlas would work.

### C2 — Razorpay webhook is unauthenticated and forgeable
`POST /api/v1/payments/webhook` has **no signature verification** (the code says so in a comment), no raw-body handling, no rate limit, and no auth. It marks an order paid based purely on `payload.payment.entity.order_id`.

In non-mock mode the identifier is generated as `` `rzp_pending_${order._id}` `` — **derivable by the customer**, who already knows their own order id. Anyone can POST a crafted `payment.captured` event and receive goods for free.

### C3 — No stock reservation; oversell and charge-without-fulfilment
`Inventory.reserved` is **read in eight places and written in none**. Stock is only decremented at capture.

Consequences:
- Two customers can both pass the availability check at order creation for the last unit.
- The loser's payment succeeds at Razorpay, then `finalizePaidOrder` throws `STOCK_INSUFFICIENT` and **aborts the transaction** — the customer is charged, the order stays `pending_payment`, and nothing alerts the operator.

### C4 — Admin generic CRUD has no validation (mass assignment)
`crud()` in `backend/src/modules/content/content.routes.js` passes `req.body` straight into `Model.create` / `findByIdAndUpdate` for blog, crop guides, testimonials, banners, coupons and contact messages. `PATCH /admin/settings` is likewise unvalidated. An admin-token holder can set `usedCount`, arbitrary schema fields, or corrupt store settings with no type checking. Lower severity than C1–C3 because it requires an admin token, but it is the difference between a mistake and a recoverable mistake.

---

## 4. High-priority problems

| ID | Problem |
|---|---|
| H1 | **No order state machine.** `PATCH /admin/orders/:id/status` accepts any enum value from any state — `delivered → confirmed` is allowed, and `cancelled` orders can be re-shipped. |
| H2 | **Refund does not restock.** `POST /admin/orders/:id/refund` flips statuses but never returns units to `Inventory`. |
| H3 | **Refund is fake.** No provider refund call; it writes a local `rfnd_<timestamp>` record only. |
| H4 | **No guest checkout.** `/orders` requires auth, so every purchase forces account creation — a well-documented conversion killer in Indian D2C. |
| H5 | **No password reset.** There is no forgot-password flow at all. A locked-out customer is permanently locked out. |
| H6 | **No shipping layer.** No pincode serviceability, no courier abstraction, no COD, no delivery estimate. `tracking.awb` is set to `AWB${Date.now()}` by the admin UI. |
| H7 | **No email/SMS/WhatsApp.** `nodemailer` and SMTP env vars exist but are never imported. Customers receive no order confirmation. |
| H8 | **No image upload pipeline.** `multer` and `cloudinary` are dependencies but unused; images are raw URL strings typed into forms. |
| H9 | **Access token in `localStorage`** (`frontend/src/stores/auth.js` zustand `persist`) — exfiltratable by any XSS. |
| H10 | **Rate limiting covers only 3 auth routes.** `/track-order`, `/contact`, `/cart/coupon` and `/payments/verify` are unthrottled — enabling order enumeration, contact spam and coupon brute-force. |

---

## 5. Medium-priority improvements

- **N+1 queries** in `loadProductCards()` — one variant query + one inventory query per product, per page.
- **Unbounded queries** — `/admin/analytics` loads *every* paid order into memory; `/admin/*` list endpoints have no pagination.
- **`inStock` filter breaks pagination** — filtering happens after the page slice, so `total` and page counts lie.
- **Search is `$text` only** — no SKU in the index, no prefix/partial/fuzzy matching, no typo tolerance.
- **No code-splitting** in either SPA — no `React.lazy`, so the campaign landing page ships to every homepage visitor.
- **Hardcoded dev image URLs** (`http://127.0.0.1:4000/demo/*.jpg`) inside live components — broken and mixed-content in production.
- **`formatInr` rounds paise away** (`maximumFractionDigits: 0`) and is used on the checkout total — displayed amount can differ from the charged amount.
- **Categories can be hard-deleted** while products still reference them; products have no delete/archive endpoint at all.
- **Wishlist is localStorage-only** on the frontend despite a complete backend API.
- **Legal pages are one-line placeholders**; Shipping, Return, Refund and Cancellation policies do not exist.
- **No tests, no CI, no structured logging, no error tracking.**

---

## 6. Area classification

| Area | Rating | Reason |
|---|---|---|
| Architecture | **Good** | Clean modular monolith, right-sized, no premature distribution |
| Authentication | **Good** | Hashed rotating refresh tokens, TTL index, short access tokens |
| Authorization | **Medium** | Customer IDOR clean; admin surface unvalidated; no granular roles |
| Products | **Medium** | Solid model; no archive, no image pipeline, no SEO fields in UI |
| Inventory | **Critical** | `reserved` never written; oversell and charge-without-stock possible |
| Cart | **Good** | Server-authoritative pricing, stock clamped on merge and update |
| Checkout | **High** | Server-calculated totals, but no guest flow and no validation on address form |
| Payment | **Critical** | Forgeable webhook; capture fails on standalone Mongo; fake refunds |
| Coupons | **Good** | Full server-side validation incl. dates, limits, per-user, product scope |
| Shipping | **Critical** | Does not exist beyond a flat fee and a manual AWB string |
| Orders | **High** | Good snapshotting; no state machine; no restock on refund |
| Reviews | **Good** | Verified-purchase gated, dedup indexed, moderated, rating recomputed |
| Admin | **Medium** | Broad coverage; unvalidated writes; no pagination or search |
| Security | **Critical** | Webhook forgery + admin mass assignment + token in localStorage |
| SEO | **Critical** | No canonical/OG/JSON-LD/sitemap/robots; CSR-only |
| Performance | **Medium** | N+1 and unbounded queries; no code-splitting; unoptimised images |
| Mobile UX | **Good** | Deliberate mobile-first work already done; sticky CTA, drawers, 2-col grids |
| Desktop UX | **Good** | Consistent tokens, coherent premium agricultural direction |
| Accessibility | **Medium** | No `<label>` elements anywhere; no focus trapping in drawers |
| Analytics | **Low** | Admin dashboard only; no event instrumentation |
| Notifications | **Low** | In-app only; no email/SMS despite dependencies present |
| Operational readiness | **Critical** | No tests, logging, monitoring, CI, or backup story |

---

## 7. Recommended implementation order

1. **Phase 0 — Stop the bleeding.** C1, C2, C3, C4. Nothing else ships before these.
2. **Phase 1 — Order correctness.** State machine, restock on refund/cancel, real refund call.
3. **Phase 2 — Checkout conversion.** Guest checkout, password reset, address validation, order confirmation email.
4. **Phase 3 — Shipping.** Pincode serviceability, provider abstraction, COD decision.
5. **Phase 4 — Operations.** Admin pagination/search, image upload, low-stock alerts, invoice.
6. **Phase 5 — Premium UX.** Skeletons, labels, focus trapping, PDP gallery, recently viewed.
7. **Phase 6 — SEO & performance.** Prerender/SSG, JSON-LD, sitemap, code-splitting, image optimisation.
8. **Phase 7 — Analytics.** Event layer, funnel tracking.
9. **Phase 8 — Premium features.** Back-in-stock alerts, reorder, comparison, loyalty.
10. **Phase 9 — Production readiness.** Tests, logging, monitoring, CI, backups.

Full task breakdown: [`IMPROVEMENT-ROADMAP.md`](./IMPROVEMENT-ROADMAP.md).

---

## 8. Scope discipline

Deliberately **not** recommended: microservices, Kubernetes, Kafka, Redis, Elasticsearch, event buses, GraphQL, or a framework migration. Current and projected scale does not justify any of them, and each would reduce the ability of a small team to operate Tamim Seeds safely.
