# Shipping / Delivery Audit

**Status: not implemented.** This document is therefore mostly an architecture recommendation rather than a findings list.

---

## 1. What exists today

```js
// backend/src/modules/settings/settings.model.js
shipping: {
  freeAbovePaise: { type: Number, default: 150000 },  // ₹1,500
  defaultPaise:   { type: Number, default: 7900 }     // ₹79
}

// backend/src/modules/cart/cart.routes.js — enrichCart()
shippingPaise = taxable === 0                             ? 0
              : taxable >= settings.shipping.freeAbovePaise ? 0
              : settings.shipping.defaultPaise

// backend/src/modules/orders/order.model.js
tracking: { carrier: String, awb: String, url: String }
```

The admin "Mark shipped" button generates `{ carrier: 'Courier', awb: 'AWB' + Date.now() }` — a placeholder, not a real consignment.

**That is the entirety of the delivery system.**

## 2. Gap matrix

| Capability | Status | Impact |
|---|---|---|
| Pincode serviceability | ❌ | Orders accepted for undeliverable addresses |
| Pincode → city/state autofill | ❌ | Avoidable address errors and failed deliveries |
| Zone/weight-based rating | ❌ | Flat ₹79 loses money on heavy or remote orders |
| Free-shipping threshold | ✅ | Works |
| COD availability | ❌ | **Blocks the dominant Indian rural payment method** |
| COD fee | ❌ | — |
| Delivery estimate (EDD) | ❌ | A top-three conversion factor in Indian e-commerce |
| Courier assignment | ❌ | Manual |
| Shipment creation | ❌ | Manual |
| Real AWB | ❌ | Fabricated |
| Tracking link | Field exists, never populated | Support load |
| Shipment status webhook | ❌ | Status is manual and always stale |
| Failed delivery / NDR | ❌ | No workflow |
| RTO handling | ❌ | No restock, no reconciliation |
| Returns | ❌ | No model, no flow |
| Packing slip / manifest | ❌ | Warehouse works from the screen |
| Multi-warehouse | ❌ | Fine for now |

## 3. Domain-specific note: seeds

Seed shipping in India carries constraints the generic model misses:

- **Weight matters** — `ProductVariant.weightGrams` exists and defaults to `0`; it is never set or used. Rating is therefore weight-blind.
- **Seasonality** — demand is concentrated in sowing windows; delivery promises that slip past a sowing window are worthless to a farmer. EDD is not cosmetic here.
- **Regulatory labelling** — lot/batch, germination percentage and expiry are commonly required on seed packaging and invoices. None are modelled. Flag for the business/legal team.

## 4. Recommended architecture

**Do not couple orders to a courier.** Introduce a thin provider interface:

```
backend/src/modules/shipping/
  shipping.service.js      // orchestration, provider-agnostic
  providers/
    manual.provider.js     // default: admin enters carrier + AWB by hand
    shiprocket.provider.js // added later without touching order code
  serviceability.model.js  // pincode → { serviceable, codAvailable, zone, etdDays }
  shipment.model.js        // orderId, provider, awb, status, events[], labelUrl
```

Interface every provider implements:

```js
{
  name,
  async checkServiceability(pincode, weightGrams, codRequested),
  async quote({ pincode, weightGrams, subtotalPaise, cod }),
  async createShipment(order),
  async track(awb),
  parseWebhook(rawBody, signature)   // → normalised status event
}
```

Order code calls `shippingService.*`; only the service knows which provider is configured. Swapping Shiprocket for Delhivery becomes one file plus one env var.

**Start with `manual.provider.js`.** It matches how the business operates today and immediately gives you a real `Shipment` record, a status history, and a webhook-shaped ingestion path — without signing a courier contract.

## 5. Serviceability data

Minimum viable version needs no external API:

```js
Serviceability {
  pincode: String (unique, indexed),
  serviceable: Boolean,
  codAvailable: Boolean,
  zone: 'local' | 'regional' | 'metro' | 'rest' | 'ne_jk',
  etdDays: Number
}
```

Seed it from the courier's published pincode list (CSV import), expose `GET /shipping/serviceability/:pincode`, and call it from the PDP and the checkout address form. This alone removes a large class of failed deliveries.

## 6. Rating rules to support

```
chargeable weight = max(actual grams, volumetric)
zone              = from Serviceability
base              = rate_card[zone][weight_slab]
cod_fee           = cod ? max(flat, pct × total) : 0
free_shipping     = subtotal >= threshold  (keep the existing setting)
```

Keep the rate card in `StoreSettings` so operators can change it without a deploy — consistent with how shipping is configured today.

## 7. Shipment status → order status mapping

```
created        → order.confirmed
picked_up      → order.shipped        + shippedAt
in_transit     → order.shipped
out_for_delivery → order.out_for_delivery   (NEW status needed)
delivered      → order.delivered      + deliveredAt
ndr / failed   → order.delivery_failed      (NEW status needed)
rto_initiated  → order.rto                  (NEW status needed)
rto_delivered  → restock + refund decision
```

`ORDER_STATUS` in `config/constants.js` currently lacks `out_for_delivery`, `delivery_failed`, `rto` and `returned`. See [`ORDER-FLOW-AUDIT.md`](./ORDER-FLOW-AUDIT.md).

## 8. Priority

| Task | Priority | Why |
|---|---|---|
| Pincode serviceability + PDP/checkout check | **High** | Prevents undeliverable orders, cheap to build |
| Delivery estimate on PDP and checkout | **High** | Direct conversion impact, especially seasonal |
| `Shipment` model + manual provider | **High** | Real tracking data without a courier contract |
| COD support + eligibility rules | **High** | Unlocks a large share of the Indian market |
| Weight-based rating | Medium | Protects margin once volume grows |
| Shiprocket/Delhivery integration | Medium | After the abstraction exists |
| NDR / RTO / returns workflow | Medium | Becomes urgent with COD |
| Label / manifest printing | Low | Manual is fine at current volume |

## 9. Acceptance criteria

- [ ] An unserviceable pincode is rejected at checkout with a clear message.
- [ ] A delivery estimate is shown on the PDP and at checkout.
- [ ] Every shipped order has a `Shipment` record with a real AWB and a tracking URL.
- [ ] Order status changes automatically from shipment events, not from a manual button.
- [ ] COD is offered only where `codAvailable` is true and the order is under the COD cap.
- [ ] An RTO restocks inventory and opens a refund decision.
- [ ] Changing courier requires no edits to `order.routes.js`.
