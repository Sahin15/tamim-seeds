# Inventory Audit

Files: `backend/src/modules/inventory/inventory.model.js`, `cart/cart.routes.js`, `orders/order.routes.js`, `products/catalog.service.js`

---

## 1. The model

```js
Inventory {
  variantId: ObjectId (unique),
  onHand: Number,
  reserved: { type: Number, default: 0, min: 0 },
  lowStockThreshold: { type: Number, default: 10 }
}
// virtual: available = max(0, onHand - reserved)
```

The three-bucket model (**available / reserved / sold**) is designed correctly.

## 2. The defect

`reserved` is **read in eight places and written in zero**.

Read sites:
- `cart/cart.routes.js` × 4 (enrich, add item, update qty, merge)
- `products/product.routes.js` × 3 (admin product list, admin inventory list)
- `products/catalog.service.js` × 1 (`getVariantsWithStock`)
- `content/content.routes.js` × 2 (analytics low-stock)
- `landing/landing.routes.js` × 1

Write sites: **none**.

`reserved` is therefore permanently `0`, and `available` is always exactly `onHand`. The entire reservation half of the design is inert.

## 3. Lifecycle as built

| Event | Effect on inventory |
|---|---|
| Add to cart | **None** — availability is checked only |
| Update cart quantity | **None** — checked only |
| Merge guest cart | **None** — quantity clamped to available, not reserved |
| `POST /orders` | **None** — per-line `quantity > availableQty` check, then discarded |
| Payment pending | **None** |
| Payment captured | `onHand -= quantity` inside a transaction |
| Payment failed | **None** |
| Order cancelled (user) | **None** |
| Order cancelled (cron, 1h) | **None** |
| Refund | **None** — units are lost permanently |
| Return | Not implemented |
| Admin edit | `onHand` set directly via `PATCH /admin/inventory/:variantId` |

## 4. Race condition (Critical)

**Setup:** one variant, `onHand = 1`, `reserved = 0`.

```
t0  Customer A  POST /orders  → availableQty=1, qty=1 → PASSES → Order A created
t1  Customer B  POST /orders  → availableQty=1, qty=1 → PASSES → Order B created
t2  Customer A  pays → finalizePaidOrder → onHand 1→0 → SUCCESS
t3  Customer B  pays → finalizePaidOrder → onHand(0) < 1
                 → throw STOCK_INSUFFICIENT → transaction ABORTS
```

**Result for Customer B:** charged by Razorpay, `Payment.status` stays `created`, `Order.status` stays `pending_payment`, no refund, no alert, and the cron will **cancel their order an hour later** while keeping their money.

This is the most serious business risk in the system. It does not require an attacker — two ordinary customers and one unit of stock are sufficient.

## 5. Secondary race: admin edit vs capture

`PATCH /admin/inventory/:variantId` does `findOneAndUpdate({ variantId }, { onHand })` — a **blind set**, not an increment. If an admin sets `onHand = 50` while a capture is decrementing, one write is lost. Low frequency, real consequence.

## 6. Non-atomic read-modify-write in capture

```js
const inv = await Inventory.findOne({ variantId }).session(session)
if (!inv || inv.onHand < item.quantity) throw ...
inv.onHand -= item.quantity
await inv.save({ session })
```

Correct only because the surrounding transaction provides isolation — and the transaction **does not work on standalone MongoDB** (see [`PAYMENT-AUDIT.md`](./PAYMENT-AUDIT.md) P-2). Without it, this is a classic lost-update.

A conditional atomic update is safer and works without transactions:

```js
const res = await Inventory.updateOne(
  { variantId, onHand: { $gte: qty } },
  { $inc: { onHand: -qty } }
)
if (res.modifiedCount !== 1) throw new AppError('Stock insufficient', 422, 'STOCK_INSUFFICIENT')
```

## 7. Other findings

| ID | Finding | Severity |
|---|---|---|
| I-1 | No stock ledger / movement history — you cannot answer "why is this SKU at 3?" | High |
| I-2 | Low-stock is computed but **never alerts** anyone; it appears only if an admin visits the page | Medium |
| I-3 | Admin analytics loads **every** inventory row with `.populate('variantId')` then filters in JS | Medium |
| I-4 | No backorder or pre-order concept — relevant for seasonal seed supply | Medium |
| I-5 | No per-variant `maxOrderQty` enforcement at cart level (field exists on the schema, unused) | Low |
| I-6 | No batch/lot or expiry tracking — **germination rate and expiry are material for seeds**, and regulated in India | High (domain) |
| I-7 | Bulk stock update / CSV import is absent; a 500-SKU catalogue is unmanageable one row at a time | Medium |

## 8. Recommended target lifecycle

```
Add to cart            → no change (soft)
POST /orders           → RESERVE:  { onHand-reserved >= qty } → $inc reserved +qty
Payment captured       → COMMIT:   $inc reserved -qty, $inc onHand -qty
Payment failed/expired → RELEASE:  $inc reserved -qty
Order cancelled        → RELEASE (if unpaid) / RESTOCK (if paid)
Refund / return        → RESTOCK:  $inc onHand +qty
Every movement         → append to StockLedger { variantId, delta, reason, refId, at, actor }
```

All four mutations expressed as **conditional atomic `updateOne` calls**, so they are safe with or without transactions.

Reservations must carry a TTL that matches the 1h `pending_payment` cron, and the cron must release them.

## 9. Acceptance criteria

- [ ] Two concurrent `POST /orders` for the last unit: exactly one succeeds, the other gets `STOCK_INSUFFICIENT` **before** any payment.
- [ ] `available = onHand - reserved` is non-zero for at least one variant during an in-flight checkout.
- [ ] Cancelling an unpaid order restores `available` immediately.
- [ ] A refund increases `onHand` by the refunded quantity.
- [ ] Every `onHand`/`reserved` change writes a ledger row.
- [ ] Capture never throws `STOCK_INSUFFICIENT` in normal operation.
- [ ] Low stock produces a notification, not just a table row.
