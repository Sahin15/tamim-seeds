# Order Flow & State Machine Audit

Files: `backend/src/modules/orders/order.model.js`, `order.routes.js`, `counter.model.js`, `config/constants.js`

---

## 1. Current statuses

```js
ORDER_STATUS = [
  'pending_payment', 'paid', 'confirmed', 'packed', 'shipped',
  'delivered', 'cancelled', 'refunded', 'partially_refunded'
]
PAYMENT_STATUS = ['created', 'authorized', 'captured', 'failed', 'refunded']
```

Separating payment status from order status is **correct** and already in place.

## 2. What is correct

- **Order numbers are atomic** — `nextOrderNumber()` uses a `Counter` document with `findOneAndUpdate({$inc})`.
- **Items are snapshotted** — name, pack label, image, unit price, line total are copied into the order, so catalogue edits never rewrite history.
- **Shipping address is snapshotted** — deleting the address later does not corrupt the order.
- **Pricing is snapshotted** including `couponCode` and `couponType`.
- **`statusHistory[]` is appended on every transition** — the audit trail exists.
- **Customer cancel is restricted** to `pending_payment` only.
- **Ownership is enforced** on list, detail and cancel.
- **`adminNotes` is `select: false`** — not leaked to customers by default. Nice touch.
- **A stale-order cron runs every 15 minutes**, cancelling `pending_payment` orders older than 1 hour.

## 3. The state machine does not exist

```js
adminOrdersRouter.patch('/:id/status', validate(z.object({
  status: z.enum(['confirmed','packed','shipped','delivered','cancelled','refunded','partially_refunded'])
})), async (req, res) => {
  const order = await Order.findById(req.params.id)
  order.status = req.body.status        // ← no transition check whatsoever
  ...
})
```

Any status can be set from any state. Illegal transitions that currently succeed:

| From | To | Why it is wrong |
|---|---|---|
| `delivered` | `confirmed` | Rewrites history; breaks review eligibility |
| `cancelled` | `shipped` | Ships a cancelled order |
| `refunded` | `delivered` | Refunded and delivered simultaneously |
| `pending_payment` | `delivered` | **Fulfils an unpaid order** |
| `delivered` | `packed` | Nonsense sequence |

The last one is the dangerous one: an admin misclick can mark an unpaid order delivered, bypassing payment entirely.

## 4. Proposed state machine

```
                    ┌──────────────────┐
                    │ pending_payment  │
                    └───┬───────┬──────┘
             payment ok │       │ fail / 1h expiry / user cancel
                    ┌───▼───┐   └────────────▶ cancelled
                    │ paid  │
                    └───┬───┘
                        │ admin accepts
                   ┌────▼──────┐
                   │ confirmed │───────────────▶ cancelled (pre-dispatch)
                   └────┬──────┘
                   ┌────▼────┐
                   │ packed  │─────────────────▶ cancelled (pre-dispatch)
                   └────┬────┘
                   ┌────▼────┐
                   │ shipped │
                   └────┬────┘
              ┌─────────┴──────────┐
     ┌────────▼─────────┐   ┌──────▼────────────┐
     │ out_for_delivery │   │ delivery_failed   │ (NDR)
     └────────┬─────────┘   └──────┬────────────┘
        ┌─────▼─────┐              │ retries exhausted
        │ delivered │              ▼
        └─────┬─────┘            rto ──▶ rto_delivered ──▶ restock
              │ return window
        ┌─────▼────┐
        │ returned │──▶ refunded | partially_refunded
        └──────────┘
```

**Statuses to add:** `out_for_delivery`, `delivery_failed`, `rto`, `returned`.

**Transition table to enforce:**

```js
const ORDER_TRANSITIONS = {
  pending_payment:  ['paid', 'cancelled'],
  paid:             ['confirmed', 'cancelled', 'refunded'],
  confirmed:        ['packed', 'cancelled', 'refunded'],
  packed:           ['shipped', 'cancelled', 'refunded'],
  shipped:          ['out_for_delivery', 'delivered', 'delivery_failed'],
  out_for_delivery: ['delivered', 'delivery_failed'],
  delivery_failed:  ['out_for_delivery', 'rto'],
  rto:              ['returned'],
  delivered:        ['returned'],
  returned:         ['refunded', 'partially_refunded'],
  cancelled:        [],
  refunded:         [],
  partially_refunded: ['refunded'],
}
```

Reject anything not in the list with `422 ORDER_STATE` — the error code already exists in the codebase.

## 5. Side effects that are missing per transition

| Transition | Required side effect | Present? |
|---|---|---|
| `→ paid` | Decrement stock, clear cart, notify | ✅ (in `finalizePaidOrder`) |
| `→ paid` | **Send confirmation email/SMS** | ❌ |
| `→ paid` | Generate invoice | ❌ |
| `→ cancelled` (unpaid) | Release reservation | ❌ (no reservations exist) |
| `→ cancelled` (paid) | Refund + restock | ❌ |
| `→ shipped` | Create real shipment, notify with AWB | ❌ manual placeholder |
| `→ delivered` | Notify, open review window | ❌ |
| `→ returned` | Restock | ❌ |
| `→ refunded` | Provider refund call, restock, release coupon usage | ❌ all three |

## 6. Findings

| ID | Finding | Severity |
|---|---|---|
| OF-1 | No transition validation — any status from any state | **Critical** |
| OF-2 | Refund does not restock | High |
| OF-3 | Refund does not call the payment provider | High |
| OF-4 | Repeated partial refunds can exceed the order total (no cumulative check) | High |
| OF-5 | `payment.status = 'refunded'` even for partial refunds | Medium |
| OF-6 | Cancelling a **paid** order is possible via the admin status route with no refund and no restock | High |
| OF-7 | No `out_for_delivery` / `returned` / `rto` statuses | Medium |
| OF-8 | No notifications on any transition except `paid` (in-app only) | High |
| OF-9 | No invoice generation | Medium |
| OF-10 | Cron cancels `pending_payment` at 1h with **no customer notification** — and a late capture then finds a cancelled order | High |
| OF-11 | Admin order list has no filter/search UI (API supports `?status=`) and no pagination controls | Medium |
| OF-12 | Admin order view does not show line items, address, or payment status — only number, status and total | High (operations) |
| OF-13 | No `cancelReason` captured on admin cancel (the field exists on the model) | Low |
| OF-14 | No actor recorded in `statusHistory` — you cannot tell which admin made a change | Medium |
| OF-15 | `serializeOrder` returns the full `statusHistory` but the customer UI never renders a timeline | Medium |

## 7. Order number format

`nextOrderNumber()` — atomic and collision-free. Worth confirming the format is human-readable for phone support (e.g. `TS-2026-00042`); a bare integer is hard to read aloud.

## 8. Acceptance criteria

- [ ] An illegal transition returns `422 ORDER_STATE` and does not mutate the order.
- [ ] `pending_payment → delivered` is impossible.
- [ ] Cancelling a paid order triggers refund and restock, or is blocked.
- [ ] Cumulative refunds cannot exceed `pricing.totalPaise`.
- [ ] Every transition records the acting admin id.
- [ ] Customers receive a notification on `paid`, `shipped` and `delivered`.
- [ ] The admin order detail shows items, address, payment status and full history.
- [ ] The customer order page shows a visual status timeline.
