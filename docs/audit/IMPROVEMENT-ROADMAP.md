# Improvement Roadmap

Complexity: **S** ≤ half day · **M** 1–3 days · **L** 3–7 days · **XL** > 1 week
Priority: **P0** blocking · **P1** high · **P2** medium · **P3** low

---

# Phase 0 — Critical bugs & security

*Nothing else ships until this phase is complete. Do not accept real payments before it.*

### P0-01 · Verify the Razorpay webhook signature
- **Problem:** `POST /api/v1/payments/webhook` has no signature verification, no auth, no rate limit, and marks orders paid.
- **Why it matters:** In live mode `razorpayOrderId` is `` `rzp_pending_${order._id}` `` — derivable by the customer. Anyone can forge a `payment.captured` event and receive goods free.
- **Current:** `backend/src/modules/orders/order.routes.js` — a comment states verification is not implemented. `RAZORPAY_WEBHOOK_SECRET` is defined and never read.
- **Recommended:** Mount `express.raw({ type: 'application/json' })` for this route **before** the global JSON parser. Compute `HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)`, constant-time compare with `x-razorpay-signature`, reject on mismatch. Persist processed `event.id` values for replay protection. Rate-limit the route.
- **Files:** `backend/src/app.js`, `backend/src/modules/orders/order.routes.js`, new `WebhookEvent` model
- **Dependencies:** none · **Risk:** low · **Priority:** P0 · **Complexity:** M
- **Acceptance:** Unsigned and wrong-signature requests return 400 and change nothing. A valid event replayed twice captures once.

### P0-02 · Make payment capture work on the configured database
- **Problem:** `finalizePaidOrder` wraps capture in a Mongoose transaction. Transactions require a replica set.
- **Why it matters:** **Verified:** `TRANSACTIONS_SUPPORTED: NO — Transaction numbers are only allowed on a replica set member or mongos`. Every capture currently throws on `MONGODB_URI=memory` and on any standalone `mongod`.
- **Current:** `backend/src/config/db.js` uses `MongoMemoryServer.create()` (standalone).
- **Recommended:** Switch dev to `MongoMemoryReplSet.create({ replSet: { count: 1 } })` or a local single-node replica set; **and** convert stock mutations to conditional atomic `updateOne` calls so capture is correct with or without transactions.
- **Files:** `backend/src/config/db.js`, `backend/src/modules/orders/order.routes.js`
- **Dependencies:** none · **Risk:** medium (touches capture) · **Priority:** P0 · **Complexity:** M
- **Acceptance:** An integration test places an order, verifies payment, and asserts `status === 'paid'` with stock decremented.

### P0-03 · Implement stock reservation
- **Problem:** `Inventory.reserved` is read in 8 places and written in none. Stock is committed only at capture, and capture is allowed to fail.
- **Why it matters:** Two customers can both order the last unit. The loser is charged, capture throws, the order stays unpaid, and the cron cancels it an hour later — money taken, nothing shipped, nobody notified.
- **Current:** `POST /orders` checks `quantity > availableQty` and discards the result.
- **Recommended:** Reserve at order creation with `updateOne({ variantId, $expr: { $gte: [{$subtract:['$onHand','$reserved']}, qty] } }, { $inc: { reserved: qty } })`. Commit at capture (`reserved -qty`, `onHand -qty`). Release on cancel, failure and cron expiry.
- **Files:** `backend/src/modules/orders/order.routes.js`, `backend/src/modules/inventory/`, `backend/src/server.js` (cron)
- **Dependencies:** P0-02 · **Risk:** medium · **Priority:** P0 · **Complexity:** L
- **Acceptance:** Two concurrent orders for one unit → exactly one succeeds, before payment. Cancelling restores availability.

### P0-04 · Validate every admin write
- **Problem:** `crud()` and `PATCH /admin/settings` pass `req.body` straight into Mongoose.
- **Why it matters:** `usedCount` can be rewritten, negative coupon values accepted, arbitrary fields set, store settings corrupted with no type checking.
- **Current:** `backend/src/modules/content/content.routes.js`
- **Recommended:** Give `crud()` an optional `createSchema` / `updateSchema` and supply one per model. Add a schema for settings. Add `runValidators: true` to every `findByIdAndUpdate`.
- **Files:** `backend/src/modules/content/content.routes.js`, `backend/src/modules/products/product.routes.js`
- **Dependencies:** none · **Risk:** low · **Priority:** P0 · **Complexity:** M
- **Acceptance:** Posting an unknown or malformed field to any admin endpoint returns 400.

### P0-05 · Global rate limiting
- **Problem:** Only 3 of ~60 endpoints are limited.
- **Why it matters:** `/track-order` leaks full PII and is enumerable; `/contact` is a spam vector; `/cart/coupon` is brute-forceable.
- **Recommended:** Global limiter (e.g. 300/min/IP) plus tighter per-route limits on track-order (5/min), contact (3/min), coupon (10/min), webhook (60/min), refresh (30/min).
- **Files:** `backend/src/app.js`
- **Dependencies:** none · **Risk:** low · **Priority:** P0 · **Complexity:** S
- **Acceptance:** Exceeding a limit returns 429 without affecting normal traffic.

### P0-06 · Harden order tracking
- **Problem:** `order.shippingAddress.phone.includes(input.slice(-10))` — substring match, unthrottled, returns name, address, items and total.
- **Recommended:** Normalise and compare the last 10 digits exactly; combine with P0-05; consider an OTP for guest tracking later.
- **Files:** `backend/src/modules/orders/order.routes.js`
- **Dependencies:** P0-05 · **Risk:** low · **Priority:** P0 · **Complexity:** S

### P0-07 · Remove hardcoded `127.0.0.1` image URLs
- **Problem:** `http://127.0.0.1:4000/demo/*.jpg` is embedded in `HomePage.jsx`, `ProductCard.jsx`, `CampaignLandingPage.jsx`, and in seeded database records.
- **Why it matters:** Broken images and mixed-content warnings in production; the `onError` fallback retries the same dead URL.
- **Recommended:** Bundle a local placeholder asset; make the seed use relative `/demo/...` paths; serve them from the API origin via config.
- **Files:** the three components, `backend/src/scripts/seed.js`
- **Dependencies:** none · **Risk:** low · **Priority:** P0 · **Complexity:** S

### P0-08 · Remove pre-filled admin credentials
- **Problem:** `admin/src/App.jsx` `LoginPage` initialises state with the real admin email and password.
- **Recommended:** Empty defaults; force a password change on first admin login.
- **Files:** `admin/src/App.jsx`, `backend/src/scripts/seed.js`
- **Dependencies:** none · **Risk:** low · **Priority:** P0 · **Complexity:** S

---

# Phase 1 — Core e-commerce correctness

### P1-01 · Order state machine
Transition table + enforcement in `PATCH /admin/orders/:id/status`; add `out_for_delivery`, `delivery_failed`, `rto`, `returned` to `ORDER_STATUS`. Record the acting admin in `statusHistory`.
`backend/src/config/constants.js`, `orders/order.routes.js` · P1 · M
**Acceptance:** `pending_payment → delivered` and `delivered → confirmed` both return `422 ORDER_STATE`.

### P1-02 · Safe refunds
Cumulative cap at `pricing.totalPaise`; restock on refund; release coupon usage; capture a reason and actor; `payment.status = 'partially_refunded'` where appropriate; call the provider refunds API in live mode.
`orders/order.routes.js`, `payments/payment.model.js` · P1 · M

### P1-03 · Cancellation side effects
Cancelling an unpaid order releases the reservation; cancelling a paid order requires refund + restock or is blocked. The 1h cron releases reservations and notifies the customer.
`orders/order.routes.js`, `server.js` · Depends on P0-03 · P1 · M

### P1-04 · Fix `inStock` pagination
Filtering after the page slice makes `total` and page counts wrong.
Use an aggregation `$lookup`, or denormalise an `inStock` flag on `Product` maintained at capture and admin stock edits.
`products/catalog.service.js` · P1 · M

### P1-05 · Batch the product-listing N+1
24 products currently cost 49 queries. Batch variants and inventory with `$in`, as `landing.routes.js` already does.
`products/catalog.service.js` · P1 · S

### P1-06 · Paginate all admin endpoints
`crud()` lists, `/admin/products`, `/admin/customers`, `/admin/reviews`, `/admin/inventory`.
`content/content.routes.js`, `products/product.routes.js` · P1 · M

### P1-07 · Aggregate analytics
Replace `Order.find(...)` + JS reduce with `$group` aggregations.
`content/content.routes.js` · P1 · S

### P1-08 · Add the missing indexes
The seven compound indexes listed in [`DATABASE-AUDIT.md`](./DATABASE-AUDIT.md) §4.
· P1 · S

### P1-09 · Logged-in cart writes to the server
Use `POST/PATCH/DELETE /cart/items` when authenticated so the server cart is always the source of truth.
`frontend/src/stores/cart.js`, `ProductPage.jsx`, `CartPage.jsx` · P1 · M

### P1-10 · Soft delete + dependency checks
Archive instead of hard delete for categories, coupons, banners and posts; block deleting a category that still has products.
`content/content.routes.js`, `categories/` · P1 · M

### P1-11 · Real health check
`/api/health` must reflect actual Mongo connectivity.
`backend/src/app.js` · P1 · S

---

# Phase 2 — Payment & checkout hardening

### P2-01 · Create real Razorpay orders
Instantiate the installed SDK; call `orders.create` in `POST /orders`; store the real id. `backend/src/modules/orders/order.routes.js` · P1 · M

### P2-02 · Razorpay Checkout on the frontend
Load `checkout.js`, open the modal, handle success/dismiss/failure, post to `/payments/verify`.
`frontend/src/pages/AccountPages.jsx` · Depends on P2-01 · P1 · M

### P2-03 · Payment reconciliation job
Poll Razorpay for orders still `pending_payment` after N minutes and capture or fail them. Closes the "browser closed after paying" hole.
`backend/src/server.js` · Depends on P2-01 · P1 · M

### P2-04 · Guest checkout
Make `Order.userId` optional; add `guestEmail`/`guestPhone`; guest cart token; convert to an account after purchase if the customer wants.
`orders/`, `cart/`, `frontend/` · P1 · L

### P2-05 · Idempotency key on order creation
Honour the `Idempotency-Key` header already specified in `docs/API-SPEC.md`.
· P2 · M

### P2-06 · Client-side checkout validation
Reuse the server Zod address schema with RHF; inline errors; `inputMode`/`type` on phone and PIN.
`frontend/src/pages/AccountPages.jsx` · P1 · S

### P2-07 · Stable, exact totals
Skeleton until server pricing resolves; stop rounding paise on the payable amount.
`frontend/src/lib/utils.js`, `AccountPages.jsx` · P1 · S

### P2-08 · Surface `couponError`
Show why a coupon was removed in cart and checkout.
· P2 · S

### P2-09 · Password reset
Hashed single-use token, expiry, email delivery, rate limit.
`auth/auth.routes.js`, new model · Depends on P4-04 · P1 · M

---

# Phase 3 — Shipping & delivery

### P3-01 · Pincode serviceability
`Serviceability` collection (pincode, serviceable, codAvailable, zone, etdDays), CSV import, `GET /shipping/serviceability/:pincode`, checks on PDP and checkout. · P1 · L
### P3-02 · Delivery estimate on PDP and checkout · P1 · M
### P3-03 · `Shipment` model + provider interface + manual provider · P1 · L
### P3-04 · COD support with eligibility rules and an optional fee · P1 · L
### P3-05 · Weight-based rating (populate `weightGrams`, rate card in settings) · P2 · M
### P3-06 · Shiprocket/Delhivery provider + status webhook · P2 · L
### P3-07 · NDR / RTO / returns workflow with restock · P2 · L

---

# Phase 4 — Inventory & order operations

### P4-01 · Stock ledger (`variantId, delta, reason, refId, actor, at`) · P1 · M
### P4-02 · Admin order detail — items, address, payment status, coupon, timeline, customer contact · P1 · M
### P4-03 · Admin order search + status filter + pagination · P1 · S
### P4-04 · Email service (nodemailer is already a dependency) — order confirmation, shipped, delivered, password reset · P1 · L
### P4-05 · SMS/WhatsApp for order milestones · P2 · M
### P4-06 · Image upload via Cloudinary signed uploads (multer + cloudinary already installed) · P1 · L
### P4-07 · Full product edit + archive · P1 · M
### P4-08 · Low-stock alerting (daily digest + dashboard banner) · P2 · S
### P4-09 · Invoice generation with GSTIN · P2 · M
### P4-10 · Rupee inputs across the admin; confirmation dialogs on destructive actions · P1 · S
### P4-11 · Full store settings page · P2 · S
### P4-12 · Admin roles (owner / catalogue / fulfilment) + audit log · P2 · L
### P4-13 · Batch/lot, germination % and expiry on variants — **check regulatory requirements with the business** · P1 · M

---

# Phase 5 — Premium UX

### P5-01 · Loading skeletons across all async surfaces · P1 · M
### P5-02 · Empty states for every list · P1 · S
### P5-03 · Real `<label>` elements + inline validation everywhere · P1 · M
### P5-04 · Focus trapping and restoration in the nav drawer and filter sheet · P1 · S
### P5-05 · PDP image gallery with zoom · P1 · M
### P5-06 · Sticky mobile add-to-cart · P1 · S
### P5-07 · Customer order status timeline (`statusHistory` already exists) · P1 · S
### P5-08 · Shop pagination + result count + active filter chips + more filters · P1 · M
### P5-09 · Real legal pages — Shipping, Return, Refund, Cancellation (**business/legal must supply the content**) · P1 · M
### P5-10 · Reviews surfaced on the PDP with a rating summary and submission form · P1 · M
### P5-11 · Server-backed wishlist; address edit/delete UI · P2 · M
### P5-12 · Display typeface for headings; reduce card chrome · P2 · S
### P5-13 · Real 404 page that preserves the URL · P2 · S
### P5-14 · WhatsApp support button · P2 · S

---

# Phase 6 — SEO & performance

### P6-01 · Full meta: canonical, Open Graph, Twitter, per-page props · P1 · M
### P6-02 · JSON-LD: Product, Offer, AggregateRating, BreadcrumbList, Organization, WebSite · P1 · M
### P6-03 · `robots.txt` + dynamically generated `sitemap.xml` · P1 · S
### P6-04 · Bot-aware prerendering for `/product/:slug` and `/category/:slug` · P1 · L
### P6-05 · Route-level code splitting with `React.lazy` · P1 · S
### P6-06 · Image optimisation — dimensions, lazy loading, WebP, `srcset` · P1 · M
### P6-07 · Canonicalise `/lp` vs `/campaign` · P2 · S
### P6-08 · Breadcrumbs in UI and markup · P2 · S
### P6-09 · Search: SKU in the index, prefix/partial matching, autocomplete · P1 · M
### P6-10 · Crop guide ↔ product cross-linking · P2 · M
### P6-11 · `product.seo` editable in the admin · P2 · S

---

# Phase 7 — Analytics & conversion

### P7-01 · Event layer (`trackEvent`) with a pluggable sink · P2 · M
### P7-02 · Instrument the funnel: product_viewed, search, add_to_cart, remove_from_cart, checkout_started, payment_initiated, payment_success, payment_failure, order_placed, coupon_applied, coupon_rejected, review_submitted · P2 · M
### P7-03 · GA4 / Meta Pixel with server-side conversion for ad campaigns · P2 · M
### P7-04 · Coupon performance reporting in the admin · P3 · S
### P7-05 · Abandoned-cart recovery (depends on P4-04) · P3 · M

---

# Phase 8 — Premium & future features

### P8-01 · Back-in-stock alerts · P2 · M
### P8-02 · Recently viewed · P3 · S
### P8-03 · Related products / frequently bought together · P2 · M
### P8-04 · Reorder from order history · P2 · S
### P8-05 · Shop-by-crop browsing · P2 · M
### P8-06 · Seed comparison · P3 · L
### P8-07 · Smart product finder (state + season + crop) · P3 · L
### P8-08 · Seasonal recommendations and sowing reminders · P3 · M
### P8-09 · Notification centre UI · P3 · S
### P8-10 · Hindi / regional language support · P3 · XL

---

# Phase 9 — Production readiness

### P9-01 · Integration tests for auth, cart, coupon, order, capture, refund (Vitest + supertest + in-memory Mongo) · P1 · L
### P9-02 · Structured logging with request ids (pino); remove `console.error` · P1 · M
### P9-03 · Error tracking (Sentry) on all three apps · P1 · S
### P9-04 · CI: lint, test, build on every PR · P1 · M
### P9-05 · Persistent local MongoDB (single-node replica set) replacing the in-memory default · P1 · S
### P9-06 · Deployment config — build commands, env var documentation, health check wiring · P1 · M
### P9-07 · Backup and restore procedure · P1 · S
### P9-08 · Uptime monitoring + alerting on failed payments and stuck orders · P1 · M
### P9-09 · Migration runner for backfills (`weightGrams`, `Order.items.sku`) · P2 · M
### P9-10 · Rotate all development secrets; confirm `.env` is ignored · P0 · S
### P9-11 · Update `docs/API-SPEC.md` to match the implemented surface · P2 · S

---

## Dependency graph (critical path)

```
P0-02 (transactions) ──▶ P0-03 (reservation) ──▶ P1-03 (cancel side effects)
                                             └──▶ P4-01 (stock ledger)
P0-01 (webhook)      ──▶ P2-01 (real rzp order) ──▶ P2-02 (checkout UI)
                                                 └──▶ P2-03 (reconciliation)
P4-04 (email)        ──▶ P2-09 (password reset)
                     └──▶ P7-05 (abandoned cart)
P3-01 (serviceability) ──▶ P3-02 (EDD) ──▶ P3-04 (COD)
P3-03 (shipment model) ──▶ P3-06 (courier) ──▶ P3-07 (NDR/RTO)
```

## Suggested sequencing

| Window | Content |
|---|---|
| Week 1 | Phase 0 in full |
| Weeks 2–3 | Phase 1 + P2-01…P2-03 (payments genuinely working) |
| Week 4 | P2-04 guest checkout, P2-06/07, P4-04 email, P2-09 password reset |
| Weeks 5–6 | Phase 3 shipping (serviceability, EDD, shipment, COD) |
| Week 7 | Phase 4 admin operations |
| Week 8 | Phase 5 premium UX |
| Week 9 | Phase 6 SEO & performance |
| Week 10 | Phase 9 production readiness, then launch |
| Post-launch | Phases 7 and 8 driven by real data |
