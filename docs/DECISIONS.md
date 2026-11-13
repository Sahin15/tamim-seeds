# Tamim Seeds — Architecture and Product Decisions

This file records **choices and the reasons**. Implementation must follow these unless a later dated amendment is added at the bottom.

---

## 1. How to read this document

Each decision has: context, options, choice, consequence. Open questions that need Nur International (business) are grouped at the end; engineering will not block planning on them — defaults are stated.

---

## D-01 — Modular monolith, not microservices

**Context:** Scalable and maintainable were requirements; a small team will operate this.

**Options:** (A) services per domain, (B) modular Express monolith, (C) serverless functions per route.

**Choice:** **B**. Modules with service boundaries.

**Why:** One deploy, one database transaction for pay+stock, one Nginx upstream. Scalability is Atlas + PM2, not network hops.

---

## D-02 — One Git repository, three apps

**Context:** Frontend, admin, API.

**Options:** (A) polyrepo, (B) monorepo with Nx, (C) simple `apps/` folders.

**Choice:** **C**.

**Why:** One PR can change a Zod field and both clients. Nx is overhead until many packages exist. No shared package in v1 (duplicate Tailwind tokens).

---

## D-03 — Separate admin SPA

**Context:** Admin could live at `/admin` in the storefront bundle.

**Choice:** **Separate Vite app**, Nginx `/admin`.

**Why:** Bundle isolation, different UX density, no need to prerender admin, clearer CSP (Razorpay only on storefront).

**Consequence:** Two builds in CI. Shared types may drift — mitigate with `API-SPEC.md` and later a small `packages/types` if pain is real.

---

## D-04 — Vite SPA + prerender, not Next.js

**Context:** SEO-friendly vs specified Vite/React/JS stack.

**Choice:** Stay on Vite. Unique slugs, meta tags, JSON-LD, sitemap, **prerender at build** for public catalogue routes. SSR only as escape hatch.

**Why:** Honour the stack; hundreds of SKUs prerender in CI. Next.js would be a second framework.

---

## D-05 — REST + TanStack Query, not GraphQL

**Choice:** REST `/api/v1`.

**Why:** CRUD and cache invalidation (`['cart']`, `['products', slug]`) map cleanly. GraphQL needs a gateway and still needs authz per field.

---

## D-06 — JWT access + refresh cookie

**Options:** (A) session in Redis, (B) long-lived JWT in localStorage, (C) short JWT + httpOnly refresh.

**Choice:** **C**.

**Why:** SPAs need Bearer for Axios; long-lived localStorage JWTs are XSS-hard. Redis sessions add infra before we need it.

---

## D-07 — Variant is the SKU; inventory 1:1 variant

**Choice:** Product (content) / Variant (pack commerce) / Inventory (stock).

**Why:** Pack sizes are how seeds are sold. Inventory collection allows a future ledger without rewriting variants.

**v1 stock reservation:** decrement on **payment capture**, not on cart. Cart does not hold stock.

---

## D-08 — Money in paise (integer)

**Choice:** All storage and API amounts are integers (paise). Display in the client.

**Why:** `0.1 + 0.2` and Mongo Double are unacceptable for GST and Razorpay (which expects paise).

---

## D-09 — Order snapshots, embedded line items

**Choice:** Embed `OrderItem` and `shippingAddress` on Order. Payment is a separate collection (gateway ids, refunds).

**Why:** History must survive price edits. Payment retry/webhook data would bloat the order; keep it next door with `orderId` unique.

---

## D-10 — Guest cart local, member cart server

**Choice:** Zustand + `localStorage` for guests; Mongo Cart for users; `POST /cart/merge` on login.

**Why:** Avoids anonymous Cart documents and GDPR-ish junk rows. Merge is a known, testable function.

**Checkout:** **registered users only in v1** (`guestCheckout: false`). Reduces unpaid-order spam. Guest can browse and fill cart, then register at checkout.

---

## D-11 — Razorpay as online payment

**Options:** Razorpay, Cashfree, PayU, Stripe (weaker UPI story for this segment).

**Choice:** **Razorpay**. Webhook is source of truth; client verify is UX.

**COD:** not in first payment milestone. Schema allows `method` extension.

---

## D-12 — Cloudinary for media

**Context:** VPS disk is fragile; Render-like hosts are ephemeral; Nginx `/uploads` does not scale to backups.

**Choice:** Cloudinary (or S3-compatible if credentials already exist — Cloudinary is the default).

**Why:** Transforms for mobile, CDN, no disk.

---

## D-13 — GST and shipping as settings, not code

**Choice:** `StoreSettings.defaultGstRateBps`, slabs, free-above. Not hardcoded 18%.

**Why:** Seed GST treatment is a business/legal input and may differ by product later (then move rate to category/product).

---

## D-14 — Reviews moderated, one per user per product

**Choice:** `pending` until admin approves. Unique `(productId, userId)`. Must have delivered order containing product.

**Why:** Agronomic claims and competitor vandalism. Variant-level reviews are too sparse at launch.

---

## D-15 — English-only v1, INR-only, single warehouse

**Choice:** No i18n framework, no multi-currency, no warehouse id.

**Why:** YAGNI. Schema notes show where fields would go.

---

## D-16 — Markdown vs HTML for product description

**Choice:** **Markdown** stored as source; render to sanitised HTML on the API or client.

**Why:** Safer than a full HTML CMS in v1; admins can still write lists and bold. If the admin later needs a visual editor, store Markdown still (WYSIWYG that emits MD) or revisit.

---

## D-17 — In-process jobs, not a worker fleet

**Choice:** `node-cron` inside the API for expiring pending orders. PM2 `cron_restart` as backup if we split later.

**Why:** One extra process is overkill until job volume exists.

---

## D-18 — No Redis in v1

**Choice:** Memory rate-limit; Mongo for sessions/tokens.

**Why:** Extra moving part. Add Redis when PM2 cluster > 1 and rate-limit must be shared, or for cache.

---

## D-19 — Roles: customer | admin only

**Choice:** Two roles. No permission matrix.

**Why:** One operator company. `staff` can be added when a packer should not see settings.

---

## D-20 — Design: custom tokens, no MUI/Ant/Bootstrap

**Choice:** Tailwind primitives as in `DESIGN-SYSTEM.md`. Serif + warm canvas + soil primary.

**Why:** Template libraries read as generic e-commerce. Brand is the product.

---

## D-21 — Deploy: Nginx + PM2 + GitHub Actions on Linux

**Choice:** Follow the specified infra. Express still binds `0.0.0.0:$PORT` for portability.

**Why:** Matches ops intent. Avoids rewriting for PaaS unless the host changes.

---

## D-22 — JavaScript only (no TypeScript)

**Context:** Specified JS. Types would help money and order status.

**Choice:** **JavaScript + Zod** as the runtime type system. JSDoc on money helpers is encouraged, not required.

**Why:** Stack lock. Zod at HTTP and env boundaries is the safety net TS would have given.

---

## 2. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| SPA SEO insufficient | Poor crop landing traffic | Phase 8 prerender; measure Search Console |
| Payment webhook missed | Paid customer, unpaid order | Client verify + webhook; reconcile job later |
| Oversell on popular pack | Trust | Capture transaction; later reservation TTL |
| Cloudinary or Razorpay outage | No images / no checkout | Status page honesty; don’t dual-write payments |
| VPS disk / Node crash | Downtime | PM2, Nginx, Atlas not on the VPS |
| Catalogue copy/legal (germination claims) | Compliance | Moderated reviews; specs as provided by Nur International |
| Scope creep (apps, Hindi, dealers, AI) | No launch | Phase 9 fence |
| Float money sneaking in | Accounting bugs | Paise + tests |
| Admin XSS via product HTML | Session theft | Markdown + sanitise; CSP |
| Atlas free-tier expiry / limits | Outage | Paid Atlas for production from day one |

---

## 3. Assumptions

1. Nur International is the **sole seller**; no marketplace commissions.
2. Catalogue is **hundreds of SKUs**, not unbounded user-generated products.
3. Primary buyers use **Android Chrome**; 360–430px is the design floor.
4. Settlement currency **INR**; shipping from **one origin in India**.
5. Support is phone/WhatsApp/email, not in-app chat.
6. Domain and TLS will exist before public launch.
7. Someone on the business side will supply **crop taxonomy, pack list, GST rate, refund policy**.
8. Photography will be provided or professionally shot; stock photos are temporary.
9. GitHub is the source of truth; production deploys only from `main` after CI.
10. “Premium” means **restraint and trust**, not animation volume.

---

## 4. Questions that need a future decision

These do not block architecture. **Defaults in parentheses** are in force until answered.

1. **GST rate and HSN** for seed SKUs? (StoreSettings default; confirm with accountant.)
2. **COD** at launch? (**No.**)
3. **Phone OTP login** vs email+password? (**Email+password;** phone stored.)
4. **Serviceable PIN codes** allowlist vs denylist? (**Pan-India, denylist empty.**)
5. **Return/replacement** for live seed (viability)? (**Replacement only if wrong SKU shipped;** policy page.)
6. **Dealer / bulk pricing**? (**Not v1.**)
7. **WhatsApp order alerts**? (**Email + in-app first.**)
8. **Hindi storefront**? (**English v1.**)
9. **Custom domain** and whether www redirects? (Ops when DNS exists.)
10. **Compare-at price** used as MRP for legal display? (**Yes, treat compare-at as MRP if set.**)
11. **Minimum order value** for checkout (beyond free-shipping threshold)? (**No extra MOV unless set in settings later.**)
12. **Lot / batch / expiry on packs**? (**Not v1;** variant can gain `lot` later.)

Do not turn these into engineering spikes until a named owner answers.

---

## 5. Amendments

| Date | Change |
|---|---|
| 2026-09-19 | Initial planning set created. |
