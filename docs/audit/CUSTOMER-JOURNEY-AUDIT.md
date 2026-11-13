# Customer Journey Audit

Traced through code from first visit to repeat purchase. Each step: does it work, is the UX logical, what breaks.

---

## Step 1 — Homepage (`frontend/src/pages/HomePage.jsx`)

**Works.** Hero carousel from `/banners?placement=home_hero` with 6s auto-advance, trust strip, live offers strip, category rail, featured grid, mid banner, stats, testimonials.

| Issue | Severity |
|---|---|
| Hero image has no `width`/`height` → layout shift (CLS) on mobile | Medium |
| `FALLBACK_HERO = 'http://127.0.0.1:4000/demo/hero.jpg'` hardcoded in a live component | High |
| Six parallel queries fire on mount with no skeletons — page assembles in visible stages | Medium |
| `<Seo />` rendered with no props — homepage has the generic default title | High (SEO) |
| No JSON-LD `Organization` / `WebSite` + Sitelinks Searchbox | Medium |

---

## Step 2 — Category & listing (`ShopPage.jsx`)

**Works.** Filter sidebar on desktop, bottom-sheet filter on mobile, sort select, 2-col mobile grid.

| Issue | Severity |
|---|---|
| Hard `limit: 24`, **no pagination UI** — product 25+ is unreachable | High |
| `inStock` filter is applied *after* the DB page slice in `loadProductCards()` → `total` and page counts are wrong | High |
| Only one filter (in-stock). No price range, crop type, pack size, or rating filter despite `cropType` being indexed | Medium |
| No result count, no active-filter chips, no "clear filters" | Medium |
| `CategoryPage` shows a bare `Loading…` string, then `<Navigate to="/shop">` on error — **destroys the URL**, so a mistyped/retired category silently becomes the shop page instead of a 404 | Medium |
| No breadcrumbs anywhere | Medium (SEO + UX) |

---

## Step 3 — Search (`SearchPage` in `ShopPage.jsx`)

**Partially works.**

Backend uses `query.$text = { $search: q }` against `productSchema.index({ name, seedVariety, cropType, shortDescription }, 'text')`.

| Issue | Severity |
|---|---|
| **SKU is not in the text index** — a farmer searching `TS-TOM-10` gets nothing | High |
| `$text` matches whole words only — "tomat" returns nothing, "tomatoes" may miss "tomato" | High |
| No typo tolerance, no autocomplete, no suggestions | Medium |
| No-results state is an empty grid with no message or recovery path | Medium |
| No search analytics — you cannot learn what customers want and you don't stock | Medium |

---

## Step 4 — Product detail (`ProductPage.jsx`)

**Works.** Variant/pack selector, quantity stepper, specs, add-to-cart.

| Issue | Severity |
|---|---|
| Add-to-cart writes **only to the local Zustand store** even when logged in — the server cart is not updated until login-merge or checkout | High |
| No image gallery / zoom — single primary image only | Medium |
| No JSON-LD `Product` + `Offer` + `AggregateRating` — no rich results in Google | High (SEO) |
| No related products, no "customers also bought", no recently viewed | Medium |
| Reviews API exists (`GET /products/:slug/reviews`) — confirm it is surfaced with a rating summary and a review form for eligible buyers | Medium |
| No delivery estimate or pincode check on PDP | Medium |
| No back-in-stock capture when `availableQty === 0` | Medium |

---

## Step 5 — Cart (`CartPage.jsx`)

**Works, recently improved.** Coupon input, offer chips, discount/shipping/GST lines, quantity steppers.

| Issue | Severity |
|---|---|
| Cart line prices are a **snapshot taken at add-to-cart time** and never refreshed. A customer who leaves the tab open through a price change sees the old price until checkout merge | High |
| Guest coupon is stored locally and only validated at checkout — the guest sees no discount preview | Medium |
| Removed/deactivated products stay in the local cart with no "no longer available" notice | Medium |
| No stock warning per line ("only 2 left") even though `availableQty` is returned by the server | Medium |
| No save-for-later / move-to-wishlist | Low |

---

## Step 6 — Login / register (`AuthPages.jsx`)

**Works.** RHF + Zod validation, guest-cart merge on both login and register.

| Issue | Severity |
|---|---|
| **No guest checkout** — account creation is mandatory to buy | High |
| **No forgot-password flow** — a locked-out customer is locked out permanently | High |
| No email verification, no OTP/phone login (the dominant pattern for Indian farmers) | Medium |
| `?next=` is honoured on login but not on register — registering from checkout lands on `/account` | Medium |
| No social login | Low |

---

## Step 7 — Address (`CheckoutPage` in `AccountPages.jsx`)

**Partially works.** Saved-address radio list; inline form when none exist.

| Issue | Severity |
|---|---|
| The inline address form has **no client validation** — it POSTs and surfaces raw server errors in a toast | High |
| No `inputMode="numeric"` / `type="tel"` on phone and PIN fields — wrong mobile keyboard | Medium |
| No pincode serviceability check, no city/state autofill from PIN | High |
| Cannot edit or delete an address from checkout (the API supports both) | Medium |
| No separate billing address | Low |

---

## Step 8 — Shipping

**Effectively absent.** Flat `shipping.defaultPaise` with a `freeAbovePaise` threshold from `StoreSettings`.

No serviceability, no courier choice, no delivery estimate, no COD, no weight-based rating. See [`SHIPPING-AUDIT.md`](./SHIPPING-AUDIT.md).

---

## Step 9 — Coupon

**Works well.** Server-validated on `POST /cart/coupon`; invalid codes are rejected with a specific message; an already-attached coupon that becomes invalid is **auto-detached** during `enrichCart` and reported via `couponError`.

| Issue | Severity |
|---|---|
| `couponError` is returned by the API but **not surfaced in the UI** — a coupon can silently disappear between cart and checkout | Medium |
| No "coupon no longer applies because you removed an item" explanation | Medium |

---

## Step 10 — Payment

**Mock only.** See [`PAYMENT-AUDIT.md`](./PAYMENT-AUDIT.md) for the full analysis. Summary of journey impact:

- Real Razorpay Checkout is never opened; live mode shows a toast saying *"Complete Razorpay payment"* and stops.
- Capture runs inside a transaction that **fails on standalone MongoDB** (verified).
- Webhook is forgeable.

---

## Step 11 — Order confirmation

**Works minimally.** Redirect to `/account/orders/:id`.

| Issue | Severity |
|---|---|
| No confirmation email/SMS — the only record is the on-screen page | High |
| No invoice / downloadable receipt | Medium |
| No "what happens next" timeline | Medium |
| Refresh-safe (server state), which is correct | Good |

---

## Step 12 — Order tracking

Two paths: authenticated `/account/orders/:id`, and guest `POST /track-order` with order number + phone or email.

| Issue | Severity |
|---|---|
| `/track-order` has **no rate limit** → order-number + phone enumeration | High |
| Phone match is `order.shippingAddress.phone.includes(input.slice(-10))` — substring, not equality | Medium |
| Tracking page shows status + total only; no timeline, no AWB, no courier link | Medium |
| `statusHistory` is captured but never rendered to the customer | Medium |

---

## Step 13 — Delivery → review

Review submission requires a **delivered order containing that product**, with a unique `(productId, userId)` index and admin moderation. **This is correctly built.**

| Issue | Severity |
|---|---|
| Nothing prompts the customer to review after delivery | Medium |
| No photo reviews, no helpful votes | Low |

---

## Step 14 — Repeat purchase

| Issue | Severity |
|---|---|
| No one-click reorder from order history | Medium |
| No seasonal reminders ("sowing window for your crop opens next month") — a genuinely high-value play for a seed brand | Medium |
| No loyalty or referral | Low |

---

## Failure-mode matrix for the journey

| Scenario | Current behaviour | Expected |
|---|---|---|
| User refreshes mid-checkout | Safe — cart and address come from the server | ✅ |
| User presses back after payment | Order page re-fetches; capture is idempotent by status | ✅ |
| Session expires mid-browse | Axios interceptor refreshes and retries once | ✅ |
| Session expires mid-checkout | Refresh works; if the refresh token is gone, the user is silently logged out mid-flow with no message | ⚠️ needs a re-auth prompt |
| Product deactivated while in cart | `enrichCart` silently drops the line; no notice to the user | ⚠️ needs an explicit message |
| Price changed while in cart | Server total silently differs from what was shown | ⚠️ needs "price updated" confirmation |
| Stock drops below cart qty | Order creation throws `STOCK_INSUFFICIENT` with the product name | ✅ good message |
| Payment fails | Order stays `pending_payment`; cron cancels after 1h | ⚠️ no retry-payment UI |
| Payment succeeds, browser closes | **Order stays unpaid** — webhook is the only recovery and it is unverified | ❌ critical |
| Double-submit of "Pay now" | Button disables via `busy`; `finalizePaidOrder` is status-idempotent | ✅ |
| Two tabs, same cart | Zustand `persist` does not sync across tabs; last write wins | ⚠️ low impact |
| Concurrent checkout, last unit | **Both orders are created**; loser fails at capture after being charged | ❌ critical |
