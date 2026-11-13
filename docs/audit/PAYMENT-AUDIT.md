# Payment Audit

File: `backend/src/modules/orders/order.routes.js` (payments live here), `backend/src/modules/payments/payment.model.js`

**This is the highest-risk area in the codebase.** Three critical defects. Do not accept real money until all three are fixed.

---

## 1. Current implementation

```
PAYMENT_MOCK = true (backend/.env)

POST /orders
  └─ Payment.create({
       orderId, userId, amountPaise,
       razorpayOrderId: PAYMENT_MOCK ? `mock_order_${order._id}`
                                     : `rzp_pending_${order._id}`,
       status: 'created', mock: PAYMENT_MOCK,
       provider: PAYMENT_MOCK ? 'mock' : 'razorpay'
     })

POST /payments/verify   [requireAuth, owner-checked]
  ├─ mock  → finalizePaidOrder()
  └─ live  → HMAC-SHA256(`${rzpOrderId}|${rzpPaymentId}`, KEY_SECRET)
             compared against razorpaySignature      ← correct algorithm

POST /payments/webhook  [no auth, no signature, no raw body]
  └─ if event === 'payment.captured' && payload.payment.entity.order_id
       → Payment.findOne({ razorpayOrderId: order_id })
       → finalizePaidOrder(payment.orderId)

finalizePaidOrder(orderId)  [mongoose transaction]
  ├─ early return if status ∈ {paid, confirmed, packed, shipped, delivered}
  ├─ payment.status = 'captured'
  ├─ for each item: Inventory.onHand -= qty, throw if short
  ├─ Coupon.usedCount++
  ├─ order.status = 'paid', paidAt, statusHistory
  ├─ Cart cleared
  └─ Notification created
```

---

## 2. What is correct

- **Signature algorithm is right.** `HMAC-SHA256("<order_id>|<payment_id>", key_secret)` matches Razorpay's documented scheme for the client callback.
- **The browser cannot self-declare success in live mode** — `/payments/verify` rejects a bad signature.
- **Ownership is enforced** on `/payments/verify` (`Order.findOne({ _id, userId: req.user._id })`).
- **Capture is idempotent by order status** — a replayed verify or duplicate webhook returns the existing order instead of double-decrementing stock or double-incrementing `usedCount`.
- **Payment status and order status are separate models** with separate enums. The architecture the brief asks for is already in place:
  - `PAYMENT_STATUS = ['created','authorized','captured','failed','refunded']`
  - `ORDER_STATUS = ['pending_payment','paid','confirmed','packed','shipped','delivered','cancelled','refunded','partially_refunded']`
- **A stale-order cron exists** — `pending_payment` orders older than 1h are cancelled every 15 minutes.
- **`Payment.orderId` is unique** — one payment record per order, preventing duplicate payment rows.

---

## 3. Critical findings

### P-1 — Webhook is unauthenticated and forgeable (CRITICAL)

```js
paymentsRouter.post('/webhook', asyncHandler(async (req, res) => {
  // Signature verification would use raw body in production.
  const event = req.body?.event
  ...
}))
```

- No `x-razorpay-signature` check.
- `RAZORPAY_WEBHOOK_SECRET` exists in env and is **never read**.
- `express.json()` consumes the body, so the raw bytes needed for HMAC are already gone — verification cannot simply be bolted on; a `express.raw()` mount is required for this route specifically.
- No rate limit, no IP allowlist, no replay window.

**Exploit:** in live mode `razorpayOrderId` is `` `rzp_pending_${order._id}` ``. The customer knows their own order id from the `POST /orders` response. They can therefore POST:

```json
{ "event": "payment.captured",
  "payload": { "payment": { "entity": { "order_id": "rzp_pending_<theirOrderId>", "id": "x" } } } }
```

…and the order is marked paid, stock is decremented, and the coupon is consumed — **with no payment made**. This is free-goods-on-demand.

**Required fix:**
1. Mount `express.raw({ type: 'application/json' })` for `/payments/webhook` only, before the global JSON parser.
2. Compute `HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)` and constant-time compare with `x-razorpay-signature`.
3. Reject on mismatch with 400 and log.
4. Persist processed `event.id` values and drop duplicates.
5. Rate-limit the route.

### P-2 — Capture transaction fails on standalone MongoDB (CRITICAL)

`finalizePaidOrder` uses `mongoose.startSession()` + `startTransaction()`. Transactions require a replica set.

**Verified during this audit against the project's own dependency:**
```
TRANSACTIONS_SUPPORTED: NO -> Transaction numbers are only allowed on a replica set member or mongos
```

With `MONGODB_URI=memory` (the committed default), **every capture throws**. The same happens on any single-node `mongod`. MongoDB Atlas is a replica set, so production on Atlas would work — but the failure mode is invisible until money is involved.

**Required fix (choose one):**
- Switch local dev to `MongoMemoryReplSet.create({ replSet: { count: 1 } })`, **or**
- Detect transaction support at boot and fall back to a non-transactional capture path guarded by conditional updates.

Either way, add an integration test that asserts a capture succeeds.

### P-3 — No real Razorpay order is ever created (CRITICAL for go-live)

`razorpayOrderId` is a fabricated string. The `razorpay` npm package is installed but **never imported**. Consequences in live mode:

- Razorpay Checkout cannot be opened (it needs a genuine `order_id`).
- No real webhook can ever match `Payment.findOne({ razorpayOrderId })`.
- The frontend live path is a dead end — `AccountPages.jsx` just calls `showToast('Complete Razorpay payment')`.

**Required fix:** instantiate the SDK, call `razorpay.orders.create({ amount, currency, receipt: orderNumber })` inside `POST /orders`, and store the returned `id`.

---

## 4. Failure-scenario matrix

| # | Scenario | Current behaviour | Expected behaviour |
|---|---|---|---|
| A | Pays, then closes the browser | Order stays `pending_payment`; webhook is the only recovery and it is unverified; cron **cancels** the order after 1h → **customer charged, order cancelled** | Verified webhook captures independently of the browser |
| B | Pays, frontend request fails | Same as A | Same as A |
| C | Pays, webhook arrives late | Would capture correctly if it arrives within the 1h window; after that the order is already cancelled and capture is blocked by state | Late webhook must either capture or open a manual-review flag; never silently drop |
| D | Frontend sends verify twice | Safe — status-based early return | ✅ correct |
| E | Webhook received twice | Safe by status, but **no `event.id` dedupe** — two different events for one order are indistinguishable | Persist processed event ids |
| F | Payment fails, customer retries | No retry UI; the existing order is stuck until cron cancels it | "Retry payment" on the order page reusing the same order |
| G | Payment succeeds, order creation fails | Cannot happen — order is created before payment | ✅ correct ordering |
| H | Order exists, payment pending forever | Cron cancels after 1h | ✅ but must also release reservations |
| I | Customer refreshes the payment page | Safe — server state | ✅ |
| J | Payment link opened twice | Both point at the same `Payment` (unique on `orderId`); capture is idempotent | ✅ |
| K | Capture throws on insufficient stock | Transaction aborts → **payment captured at Razorpay, order left unpaid, nobody notified** | Reserve at order creation so this cannot happen; if it still does, auto-refund and alert |
| L | Partial refund | `order.status = 'partially_refunded'`, local record only | Call the provider refund API |

---

## 5. Refund audit

```js
adminOrdersRouter.post('/:id/refund', ...)
  payment.status = 'refunded'
  payment.refunds.push({ refundId: `rfnd_${Date.now()}`, ... })
  order.status = amount < total ? 'partially_refunded' : 'refunded'
```

| Issue | Severity |
|---|---|
| **No provider refund call** — money is never returned; only local state changes | Critical (once live) |
| **No restock** — refunded units are permanently lost from inventory | High |
| `payment.status` is set to `refunded` even for a partial refund | Medium |
| No cumulative check — repeated partial refunds can exceed the order total | High |
| No reason, no audit trail of which admin issued it | Medium |
| `refundId` is a timestamp, not a provider id | Medium |

---

## 6. Recommended target design

```
Payment status:  created → authorized → captured → refunded | partially_refunded
                        ↘ failed
Order status:    pending_payment → paid → confirmed → packed → shipped
                                     → out_for_delivery → delivered
                 any → cancelled (rules apply)
                 delivered → returned → refunded
```

**Capture must be reachable from three independent paths**, all converging on one idempotent function:
1. Client callback with a verified signature.
2. Verified webhook.
3. A reconciliation job that polls Razorpay for orders still `pending_payment` after N minutes.

Path 3 is what protects scenarios A and B, and it is the standard safety net for any Indian payment integration.

---

## 7. Acceptance criteria

- [ ] `POST /payments/webhook` rejects any request without a valid `x-razorpay-signature` over the raw body.
- [ ] Replaying a valid webhook twice produces exactly one capture (verified by `event.id`).
- [ ] A capture succeeds on the configured database (integration test).
- [ ] `POST /orders` returns a genuine Razorpay `order_id`.
- [ ] Closing the browser after paying still results in a paid order within 5 minutes.
- [ ] A refund calls the provider, restocks inventory, and cannot exceed the order total in aggregate.
- [ ] No code path can mark an order paid without either a verified signature or a verified webhook.
