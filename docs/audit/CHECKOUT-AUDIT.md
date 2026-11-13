# Checkout Audit

Files: `frontend/src/pages/AccountPages.jsx` (`CheckoutPage`), `backend/src/modules/cart/cart.routes.js`, `backend/src/modules/orders/order.routes.js`

---

## 1. What is correct

**The single most important property of a checkout is present:** the customer cannot influence the amount charged.

`POST /orders` ignores every number sent by the browser. It loads the server-side cart, runs `enrichCart()`, and derives:

```js
subtotalPaise  = Σ (variant.pricePaise × item.quantity)   // price read from DB
discountPaise  = validated coupon applied to server subtotal
shippingPaise  = 0 if taxable === 0
                 0 if taxable >= settings.shipping.freeAbovePaise
                 else settings.shipping.defaultPaise
taxPaise       = floor(taxable × settings.defaultGstRateBps / 10000)
totalPaise     = taxable + shippingPaise + taxPaise
```

The request body accepts only `{ addressId, notes }` — enforced by Zod, and `validate()` **replaces** `req.body` with the parsed result, so extra keys are discarded.

Also correct:
- Address ownership is verified (`Address.findOne({ _id, userId: req.user._id })`).
- Per-line availability is re-checked against live inventory before the order is written.
- `nextOrderNumber()` uses an atomic counter document.
- Order items are **snapshotted** — later price edits never rewrite an existing order.
- The "Pay now" button disables while in flight.

**Verdict on price manipulation: SAFE.** A customer cannot alter price, quantity pricing, discount, shipping, tax, or total.

---

## 2. Manipulation attempts and outcomes

| Attack | Outcome |
|---|---|
| Send `totalPaise` in the order body | Stripped by Zod |
| Send a negative `quantity` | `z.number().int().positive()` rejects |
| Send `quantity` above stock | `STOCK_INSUFFICIENT` at cart update and again at order creation |
| Send another user's `addressId` | 404 — ownership filter |
| Apply an expired coupon | `COUPON_EXPIRED` from `validateCouponForCart` |
| Apply a coupon below minimum | `COUPON_MIN_SUBTOTAL` |
| Reuse a per-user-limited coupon | `COUPON_USER_LIMIT` (counts non-cancelled orders with that code) |
| Stack two coupons | Impossible — `cart.couponCode` is a single field |
| Edit the price in localStorage | Ignored — server reads the variant from the DB |
| Replay `POST /payments/verify` | Idempotent — `finalizePaidOrder` returns early once status is paid |
| **Forge a webhook** | **Succeeds.** See [`PAYMENT-AUDIT.md`](./PAYMENT-AUDIT.md) |

---

## 3. Findings

### CH-1 — Order creation does not reserve stock (Critical)
Availability is *checked* then discarded. Between `POST /orders` and capture, any other customer can consume the same units. See [`INVENTORY-AUDIT.md`](./INVENTORY-AUDIT.md).

### CH-2 — No guest checkout (High)
`ordersRouter.post('/')` is wrapped in `requireAuth`, and `CheckoutPage` redirects to `/login?next=/checkout`. Forced registration is one of the largest measurable drops in D2C funnels. The data model supports it with one change: make `Order.userId` optional and add `guestEmail` / `guestPhone`.

### CH-3 — Address form has no client validation (High)
```jsx
{['fullName','phone','line1','city','state','pincode'].map((key) => (
  <input placeholder={addressLabels[key]} value={form[key]} ... />
))}
```
No RHF, no Zod, no required attributes, no inline errors. The server schema (`addressBody`, including `pincode: /^\d{6}$/`) is the only gate, so the customer discovers a bad PIN as a toast after pressing Pay. The same Zod schema should run client-side.

### CH-4 — Total changes mid-flow (High)
On mount the summary renders local cart prices; once `/cart/merge` resolves, `pricing` replaces them. The payable number can visibly change while the customer is reading it. Render a skeleton until server pricing arrives.

### CH-5 — `formatInr` rounds paise away (Medium)
`frontend/src/lib/utils.js` uses `maximumFractionDigits: 0`. A total of `₹1,234.56` displays as `₹1,235`. Acceptable on a product card; **not acceptable on the amount being charged**.

### CH-6 — No serviceability check (High)
Any 6-digit PIN is accepted. Orders can be placed for addresses the business cannot deliver to, and there is no way to block or surcharge remote pincodes.

### CH-7 — No COD (High for Indian agri)
Cash on delivery is the dominant payment method for rural and semi-urban Indian buyers. There is no COD path, no COD fee, and no COD eligibility rule.

### CH-8 — No order-review step (Medium)
The customer goes straight from address to payment. There is no final screen showing address + items + total together with an explicit confirm.

### CH-9 — `couponError` is not displayed (Medium)
`enrichCart` detaches a coupon that has become invalid and returns `couponError`. The checkout page ignores this field, so the discount can vanish without explanation.

### CH-10 — No idempotency key on order creation (Medium)
A double-submit that races the `busy` flag (slow network, duplicate tab) creates two orders. `docs/API-SPEC.md` already specifies an `Idempotency-Key` header; it is not implemented.

### CH-11 — Redundant merge calls (Low)
`/cart/merge` runs on mount *and* again inside `placeOrder`, each potentially followed by `/cart/coupon`. Up to four round-trips before the order request.

---

## 4. Required server-side order of operations

The target sequence for a correct checkout:

```
1  Validate address ownership
2  Load server cart, enrich (prices, coupon, shipping, tax)   ← already correct
3  Validate serviceability for the destination pincode         ← missing
4  RESERVE stock atomically per line                           ← missing
5  Create Order(pending_payment) with the reserved snapshot
6  Create a REAL Razorpay order, store its id                  ← missing
7  Return { order, razorpayOrderId, amount, keyId }
8  Client opens Razorpay Checkout                              ← missing
9  Verify signature OR receive a verified webhook
10 Capture: convert reservation → decrement onHand, mark paid
11 On expiry/failure/cancel: RELEASE the reservation           ← missing
```

Steps 1, 2, 5 and 10 exist and are sound. Steps 3, 4, 6, 8 and 11 are the work.

---

## 5. Acceptance criteria for a hardened checkout

- [ ] A guest can complete a purchase with email + phone and no password.
- [ ] Every displayed total equals the amount charged, to the paise.
- [ ] The address form validates client-side with the same Zod schema as the server.
- [ ] An unserviceable pincode blocks checkout with a clear message before payment.
- [ ] Stock is reserved at order creation and released on cancel/expiry.
- [ ] Two concurrent checkouts for one unit produce exactly one successful order.
- [ ] Submitting the order twice with the same idempotency key yields one order.
- [ ] A coupon invalidated mid-flow produces a visible, explanatory message.
