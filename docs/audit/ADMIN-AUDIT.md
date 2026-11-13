# Admin Operations Audit

File: `admin/src/App.jsx` (~1,400 lines, single module), `admin/src/lib/api.js`

Perspective used: *a real Nur International employee running the store on a Monday morning.*

---

## 1. Coverage

| Area | Status |
|---|---|
| Dashboard (revenue, order counts, new customers, low stock, top products) | ✅ |
| Products — create | ✅ full field set |
| Products — price / MRP inline edit per variant | ✅ recently added |
| Products — activate / deactivate | ✅ |
| Products — edit name, description, images, category | ❌ |
| Products — delete / archive | ❌ no endpoint at all |
| Variants — add a second pack size to an existing product | ❌ (API exists, no UI) |
| Categories | ✅ create / delete (no edit) |
| Inventory — on-hand, reserved, available, low-stock threshold, low-stock filter | ✅ recently added |
| Orders — list, status buttons, refund | ✅ minimal |
| Orders — line items, address, payment status | ❌ |
| Customers — list, block / unblock | ✅ |
| Coupons — full timed offer management | ✅ recently added |
| Banners — create with image URL | ✅ |
| Blog / Crop Guides / Testimonials | ✅ create / delete |
| Reviews — approve / reject | ✅ |
| Contact messages | ✅ list |
| Store settings | ✅ partial (5 fields) |
| Campaign landing page | ✅ **best surface in the app** |
| Image upload | ❌ URL strings only |
| Invoices / packing slips | ❌ |
| Bulk import / export | ❌ |
| Audit log | ❌ |

Coverage is genuinely broad. The problems are depth and safety, not breadth.

---

## 2. Operational pain points

### A-1 — Orders are near-unusable for fulfilment (High)
The order card shows order number, status and total. It does **not** show what was ordered, where it ships, or whether payment succeeded. An employee cannot pack a box from this screen — they would need database access.

Missing: line items, shipping address, payment status, coupon used, customer contact, status history, order date. `serializeOrder` already returns all of it.

### A-2 — No order search or filter UI (High)
The API supports `?status=` and pagination; the UI exposes neither. A customer calling about order `TS-00042` cannot be found except by scrolling.

### A-3 — No image upload (High)
Every image is a URL typed into a text field. An employee with a photo on their phone cannot add a product. `multer` and `cloudinary` are installed but unused. This blocks day-to-day catalogue work more than any other gap.

### A-4 — Products cannot be fully edited (High)
Only price, MRP and active state are editable. A typo in a name, a wrong description, a wrong category or a bad image requires deleting and recreating — and there is **no delete endpoint**, so it is unrecoverable through the UI.

### A-5 — Paise everywhere in the UI (Medium, high blast radius)
Coupon `minSubtotalPaise` and `maxDiscountPaise` are raw paise inputs. An operator typing `500` intending ₹500 creates a ₹5 threshold. Product creation asks for "Price (paise)". The inventory/product price editors convert to rupees correctly — the inconsistency is the hazard. Every money field should accept rupees.

### A-6 — Destructive actions have no confirmation (Medium)
Delete buttons on categories, coupons, blog posts, testimonials and banners fire immediately. Refund fires immediately. No `window.confirm`, no undo. Deleting a category orphans its products.

### A-7 — No pagination on any list (Medium)
Products, customers, reviews, orders, messages all render the entire collection. Fine now; unusable at a few thousand rows, and it will degrade gradually rather than fail loudly.

### A-8 — No low-stock alerting (Medium)
Low stock is visible only if someone opens the page. No email, no dashboard banner, no daily digest. Stockouts will be discovered by customers first.

### A-9 — No failed/pending payment visibility (High)
There is no screen listing orders stuck in `pending_payment`, no payment-status column, and no reconciliation view. Given the payment defects in [`PAYMENT-AUDIT.md`](./PAYMENT-AUDIT.md), these are exactly the orders that need human eyes, and they are invisible.

### A-10 — Refund is unsafe (High)
One click, no confirmation, no amount input in the UI (the API accepts a partial amount), no reason field, no restock, and no real provider call. Repeated clicks can push cumulative refunds past the order total.

### A-11 — Settings page exposes 5 of ~20 fields (Medium)
Shipping thresholds, GST rate, homepage stats, hero content, social links, GSTIN and address are all in `StoreSettings` but not editable. Changing the free-shipping threshold requires a developer.

### A-12 — No admin roles (Medium)
One `admin` role. A packing assistant has the same power as the owner: repricing, refunds, customer blocking.

### A-13 — No audit log (Medium)
Nothing records who changed a price, who refunded, who overrode an order status. With multiple staff this becomes a real dispute problem.

### A-14 — Login form ships pre-filled credentials (Medium — security)
`useState('admin@tamimseeds.in')` / `useState('Admin@12345')` in `LoginPage`. Convenient in development, dangerous if deployed.

### A-15 — Single 1,400-line `App.jsx` (Low)
Works and is readable, but it is a merge-conflict magnet and every page re-renders in one module.

---

## 3. What is good

- **Landing page editor** — sectioned, field-complete, preview link, publish toggle, add/remove for repeaters. This is the quality bar the rest of the admin should meet.
- **Coupon manager** — timed windows with `datetime-local`, min/max, usage and per-user limits, edit + enable/disable, usage counter in the table.
- **Inventory page** — product name, on-hand, reserved, available, threshold, low-stock filter, row highlighting, inline save.
- **Product price editing** — rupee inputs, per-variant, immediate cache invalidation.
- **Mobile drawer** — the admin is usable on a phone, which is unusual and genuinely valuable for a small operator.
- **Token refresh interceptor** — recently added; sessions no longer die silently.
- **Consistent TanStack Query invalidation** — the UI stays truthful after writes.

---

## 4. Monday-morning test

| Task | Can they? |
|---|---|
| See yesterday's revenue | ✅ |
| Find order TS-00042 | ❌ scroll only |
| See what is in an order | ❌ |
| Print a packing slip | ❌ |
| Mark an order shipped with a real AWB | ⚠️ fake AWB only |
| Tell whether a customer actually paid | ❌ |
| Add a product from a phone photo | ❌ |
| Fix a product name typo | ❌ |
| Change a price | ✅ |
| Update stock after a delivery | ✅ |
| See what is running out | ✅ if they look |
| Launch a weekend 15%-off coupon | ✅ |
| Refund a customer's money | ❌ local state only |
| Change the free-shipping threshold | ❌ |
| Reply to a contact message | ❌ read only |

**Seven of fifteen routine tasks are blocked or unsafe.**

---

## 5. Priority

1. Order detail view + status/search filter + payment status (A-1, A-2, A-9)
2. Image upload (A-3)
3. Full product edit + archive (A-4)
4. Safe refund: confirmation, amount, reason, restock, provider call (A-10)
5. Rupee inputs everywhere (A-5)
6. Confirmation dialogs on destructive actions (A-6)
7. Full settings page (A-11)
8. Low-stock alerting (A-8)
9. Pagination on all lists (A-7)
10. Admin roles + audit log (A-12, A-13)

## 6. Acceptance criteria

- [ ] An employee can fulfil an order end to end without database access.
- [ ] Orders can be found by number and filtered by status.
- [ ] Payment status is visible on every order.
- [ ] Products can be created and fully edited, including images, from a phone.
- [ ] No money field anywhere in the admin accepts paise.
- [ ] Every destructive action confirms first.
- [ ] Refunds restock, are capped at the order total, and record a reason and an actor.
- [ ] Low stock generates a proactive notification.
