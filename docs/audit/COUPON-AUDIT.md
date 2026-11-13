# Coupon / Discount Engine Audit

Files: `backend/src/modules/coupons/coupon.model.js`, `cart/cart.routes.js`, `content/content.routes.js` (`/active-offers`, admin CRUD), `admin/src/App.jsx` (`CouponsPage`), `frontend/src/pages/CartPage.jsx`

**This is the healthiest non-trivial subsystem in the codebase.**

---

## 1. Model

```js
Coupon {
  code: String (unique, uppercase),
  type: 'percentage' | 'fixed',
  value: Number,
  minSubtotalPaise: Number = 0,
  maxDiscountPaise: Number?,
  startsAt: Date?,  endsAt: Date?,
  usageLimit: Number?,  usedCount: Number = 0,
  perUserLimit: Number = 1,
  productIds: [ObjectId],
  isActive: Boolean = true
}
```

## 2. Capability matrix

| Capability | Status |
|---|---|
| Percentage discount | ✅ |
| Fixed discount | ✅ |
| Minimum order value | ✅ enforced |
| Maximum discount cap | ✅ enforced |
| Product-specific | ✅ model + validation (`productIds`) — **no admin UI** |
| Category-specific | ❌ not modelled |
| First-order only | ❌ (`perUserLimit: 1` approximates it, but does not mean the same thing) |
| User-specific coupon | ❌ no `userIds` field |
| Total usage limit | ✅ |
| Per-user usage limit | ✅ counted from non-cancelled orders |
| Start date | ✅ |
| Expiry date | ✅ |
| Active/inactive toggle | ✅ |
| Coupon stacking | ❌ by design — single `cart.couponCode`. **Correct choice.** |
| Free-shipping coupon | ❌ discount only affects subtotal |
| Payment-method restriction | ❌ |
| Auto-apply best coupon | ❌ |

## 3. Validation — correct

`validateCouponForCart(coupon, subtotalPaise, userId, productIdsInCart)` throws a **specific** error code for each failure:

| Condition | Code |
|---|---|
| Missing / inactive | `COUPON_INVALID` |
| `startsAt` in the future | `COUPON_NOT_STARTED` |
| `endsAt` in the past | `COUPON_EXPIRED` |
| `usedCount >= usageLimit` | `COUPON_EXHAUSTED` |
| Below `minSubtotalPaise` | `COUPON_MIN_SUBTOTAL` (message includes the rupee amount) |
| No cart product in `productIds` | `COUPON_PRODUCT` |
| User already at `perUserLimit` | `COUPON_USER_LIMIT` |

Discount computation is clamped correctly:

```js
discount = type === 'percentage' ? floor(subtotal * value / 100) : value
if (maxDiscountPaise) discount = min(discount, maxDiscountPaise)
return max(0, min(discount, subtotal))     // can never exceed the subtotal
```

**Integer arithmetic in paise throughout — no float drift.**

## 4. Recalculation on cart change — correct

`enrichCart()` re-validates the attached coupon on **every** cart read. If the cart has changed such that the coupon no longer qualifies, the coupon is **detached and persisted**, and `couponError` is returned.

Behaviour across the required test sequence:

| Event | Result |
|---|---|
| Coupon applied | Validated, attached, discount shown |
| Item quantity reduced below minimum | Auto-detached, `couponError` set |
| Only qualifying product removed | Auto-detached (`COUPON_PRODUCT`) |
| Price changed by admin | Recomputed against the new subtotal |
| Coupon expires while in cart | Auto-detached on next read |
| Order placed | `usedCount++` **only at capture**, inside the transaction |

Incrementing `usedCount` at capture rather than at order creation is the right call — abandoned carts do not burn coupon inventory.

## 5. Findings

| ID | Finding | Severity |
|---|---|---|
| CP-1 | **`couponError` is never displayed.** Both `CartPage` and `CheckoutPage` ignore the field, so a coupon can silently vanish and the customer sees only a higher total. | Medium |
| CP-2 | **Guest coupons are not previewed.** A guest's code is stored in Zustand and applied at checkout, so the guest never sees the discount before registering — removing the incentive at exactly the moment it should work. | Medium |
| CP-3 | **`POST /cart/coupon` has no rate limit** — codes are brute-forceable, and error codes are distinct enough to confirm a code exists (`COUPON_MIN_SUBTOTAL` proves validity). | Medium |
| CP-4 | **Admin CRUD is unvalidated.** `crud(Coupon)` passes `req.body` straight through — `usedCount` can be set arbitrarily, `value` can be negative, `type` can be any string (Mongoose enum catches `type`, nothing catches the rest). | High |
| CP-5 | **No `productIds` picker in the admin UI** — a modelled and validated feature is unreachable for operators. | Medium |
| CP-6 | **`usedCount` is never decremented on refund/cancel** — a refunded order permanently consumes a coupon slot. | Medium |
| CP-7 | **Per-user counting is order-based**, so two simultaneous checkouts by the same user can both pass the limit check. | Low |
| CP-8 | **No coupon analytics** — redemption count, revenue influenced, and AOV impact are not tracked. | Medium |
| CP-9 | **`/active-offers` exposes every active coupon publicly**, including `minSubtotalPaise`. Fine for public promos, wrong the moment a targeted/private code is created. Needs an `isPublic` flag. | Medium |
| CP-10 | **No free-shipping coupon type** — the single most effective offer type in Indian e-commerce is unavailable. | Medium |

## 6. Admin UI assessment

`CouponsPage` in `admin/src/App.jsx` is **good**: create and edit, `datetime-local` start/end pickers, min/max, usage and per-user limits, active toggle, and a table showing the window and `used / limit`.

Gaps: values are entered in **paise** (`minSubtotalPaise`, `maxDiscountPaise`) with no rupee helper — an operator typing `500` meaning ₹500 creates a ₹5 threshold. This is an operational footgun worth fixing.

## 7. Acceptance criteria

- [ ] An invalidated coupon shows an explicit message in cart and checkout.
- [ ] Guests see the discount applied before being asked to register.
- [ ] Coupon endpoints are rate-limited.
- [ ] Admin coupon writes are Zod-validated; `usedCount` is not client-settable.
- [ ] Refunding an order releases the coupon usage.
- [ ] Amount fields in admin are entered in rupees and converted on submit.
- [ ] Private coupons are excluded from `/active-offers`.
