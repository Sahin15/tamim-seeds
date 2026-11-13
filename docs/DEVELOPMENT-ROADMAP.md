# Tamim Seeds — Development Roadmap

**Rule:** Each phase ships a **testable slice**. Do not start the next phase’s features until the current slice is demoable.

**Rule:** This is a phase plan, not an implementation dump. No application code in this document.

---

## 0. Planning (this phase) — current

**Deliverable:** `/docs` set (product, architecture, database, API, design, security, roadmap, decisions).

**Exit:** Nur International / engineering agrees the assumptions in `DECISIONS.md` or records deltas there.

---

## Phase 1 — Foundation

**Goal:** Empty apps that boot, talk to Atlas, and deploy the same way production will.

**Includes:**

- Repo layout `backend/`, `frontend/`, `admin/`.
- Express: health, helmet, cors, error middleware, env validation (Zod).
- Mongoose connection, `User` model, admin seed script.
- Vite React shells, Tailwind tokens from `DESIGN-SYSTEM.md`, React Router layouts.
- Axios + TanStack Query providers.
- GitHub Actions: lint on PR.
- Nginx/PM2 sample config in repo (not necessarily live yet).

**Does not include:** catalogue UI, cart, payments.

**Verify:** `GET /api/health` returns db up; web and admin render a branded empty home/login frame.

---

## Phase 2 — Identity

**Goal:** Customers and admin can register/login; tokens work.

**Includes:**

- Auth module (register, login, admin login, refresh, logout, password change).
- `me` profile.
- Frontend auth pages, protected routes, Zustand session flag + memory access token.
- Rate limits on login.

**Verify:** customer cannot hit admin API; refresh cookie rotation; blocked user cannot use an old access token after status check.

---

## Phase 3 — Catalogue (admin write, public read)

**Goal:** A variety with pack sizes and images appears on the storefront.

**Includes:**

- Categories, products, variants, inventory, media upload (Cloudinary).
- Admin CRUD screens.
- Storefront: home (static sections + featured), category, listing (filter/sort), search, PDP.
- SEO: helmet titles, slug routes, JSON-LD on PDP.
- Seed a handful of real Tamim-like products for UI work.

**Verify:** filter by crop; pack picker changes price and stock; inactive product 404s.

---

## Phase 4 — Cart, wishlist, addresses

**Goal:** A logged-in user can assemble a legal cart.

**Includes:**

- Server cart + merge from guest.
- Wishlist.
- Address book.
- MOQ and stock 422 handling in UI.
- Cart page + mini cart.

**Verify:** guest add → login → merge; qty below MOQ rejected; out-of-stock variant cannot add.

---

## Phase 5 — Checkout, orders, Razorpay

**Goal:** Money in, order visible, stock down.

**Includes:**

- StoreSettings shipping/tax.
- Coupons (optional to demo in same phase if small; otherwise Phase 5b).
- `POST /orders`, payment verify, webhook, idempotent capture.
- Order history and tracking stepper.
- Email: order paid (SMTP).
- Job: expire `pending_payment`.

**Verify:** webhook-only payment (disable client verify) still fulfils; replay webhook safe; failed payment leaves stock intact.

**Coupons:** implement apply/revalidate here if time; otherwise immediately after in 5b before launch.

---

## Phase 6 — Reviews, merchandising, notifications

**Includes:**

- Review submit + admin moderation + aggregates.
- Banners CMS on home.
- In-app notification list for order events.
- Related products.

**Verify:** unapproved review hidden; delivered-order gate.

---

## Phase 7 — Admin operations completeness

**Includes:**

- Orders board (status, AWB, refund initiate).
- Customer list / block.
- Coupon admin (if not done).
- Inventory low-stock dashboard.
- Analytics endpoint + dashboard cards.
- Store settings UI.

**Verify:** status machine rejects illegal jumps; refund updates payment and order.

---

## Phase 8 — SEO, legal, production hardening

**Includes:**

- Prerender (or confirmed crawler HTML) for home, categories, products.
- sitemap.xml, robots.txt.
- Legal pages.
- Security checklist in `SECURITY.md`.
- Image CDN transforms.
- Performance pass (listing on throttled 4G).
- Backup restore drill on Atlas.
- Production env, domain, TLS.

**Launch candidate** when Phase 5–8 are green on production-like data.

---

## Phase 9 — Post-launch (explicitly later)

Only after real orders:

- COD, WhatsApp Business notifications, Hindi, dealer pricing, CSV import, Redis, Sentry, GA4, lot/batch tracking.

Do not pull these into Phase 1–8.

---

## Suggested calendar (indicative)

For a **small team (1–2 engineers)** familiar with the stack:

| Phase | Calendar |
|---|---|
| 1 Foundation | 3–5 days |
| 2 Identity | 3–4 days |
| 3 Catalogue | 8–12 days |
| 4 Cart / wishlist | 4–6 days |
| 5 Payments | 6–8 days |
| 6 Reviews / banners | 3–5 days |
| 7 Admin ops | 5–7 days |
| 8 Hardening | 5–8 days |

Total **~6–10 weeks** to a careful launch, not a weekend MVP. Compress only by cutting merchandising polish, not payment correctness.

---

## Dependencies between phases

```
1 Foundation
    → 2 Identity
        → 3 Catalogue (admin can exist with auth)
            → 4 Cart (needs variants)
                → 5 Checkout (needs cart + address + settings)
                    → 6 Reviews (needs delivered orders)
                    → 7 Admin ops (can overlap 6)
                        → 8 Launch
```

Phase 3 admin UI and Phase 3 storefront can be parallel after API models exist.

---

## Testing policy (all implementation phases)

- API: unit tests for money, coupon math, order state machine, inventory decrement idempotency.
- API: integration tests for authz (IDOR) and payment signature failure.
- Web: critical flows with component or Playwright later (Phase 8).
- No requirement for 100% coverage.

---

## What “done” means for the first production release

Matches `PRODUCT-SPEC.md` §13: browse → pack → pay → track, and admin can run the catalogue without deploys.
