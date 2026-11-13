# Tamim Seeds — API Specification

**Style:** REST, JSON, versioned prefix `/api/v1`  
**Auth:** Bearer access JWT; refresh via httpOnly cookie  
**Validation:** Zod on all write bodies and relevant query params  

This is a **planning contract**. It is not an OpenAPI file yet; implement handlers to match these resources and status codes.

---

## 1. Conventions

### 1.1 Base URL

- Production: `https://<domain>/api/v1`
- Local: `http://localhost:<PORT>/api/v1`

Nginx strips nothing: the API app mounts at `/api/v1`.

### 1.2 Headers

| Header | Use |
|---|---|
| `Authorization: Bearer <access>` | Authenticated routes |
| `Content-Type: application/json` | JSON bodies |
| `Idempotency-Key` | Optional on `POST /orders` (UUID) to avoid double place |

### 1.3 Envelope

Success:

```json
{ "data": { } }
```

Lists:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
}
```

Error:

```json
{
  "error": {
    "code": "STOCK_INSUFFICIENT",
    "message": "Only 4 packs left for this size.",
    "details": [{ "path": "quantity", "message": "…" }]
  }
}
```

### 1.4 HTTP codes

| Code | When |
|---|---|
| 200 | GET/PATCH success |
| 201 | POST create |
| 204 | DELETE success (no body) |
| 400 | Validation |
| 401 | Missing/invalid token |
| 403 | Authenticated but not allowed |
| 404 | Unknown resource |
| 409 | Duplicate (SKU, email, review) |
| 422 | Business rule (MOQ, coupon, stock) |
| 429 | Rate limit |
| 500 | Unexpected |

### 1.5 Pagination, sort, filter

Query: `page` (1-based), `limit` (max 50, default 20).

Public product sort: `sort=price_asc|price_desc|newest|featured|rating`.

### 1.6 Money

All amounts in **paise** (integers) in the API. The client formats INR. This avoids float and locale bugs in the contract.

### 1.7 Public vs auth vs admin

- **Public:** catalogue, banners, health.
- **Customer:** cart, checkout, orders, profile, wishlist, reviews write.
- **Admin:** `/admin/*` routes, `role=admin`.

---

## 2. Health

`GET /health` (also mount unversioned `GET /api/health` for load balancers)

Response: `{ "data": { "status": "ok", "db": "up" } }`

---

## 3. Auth

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | No | Create customer |
| POST | `/auth/login` | No | Customer login |
| POST | `/auth/admin/login` | No | Admin login (stricter rate limit) |
| POST | `/auth/refresh` | Cookie | Rotate tokens |
| POST | `/auth/logout` | Yes | Revoke refresh |
| POST | `/auth/forgot-password` | No | Email reset token |
| POST | `/auth/reset-password` | No | Set new password |

**Register body:** `{ name, email, phone, password }`  
**Login body:** `{ email, password }`  
**Response data:** `{ user: { id, name, email, role }, accessToken }`  
Refresh token is **not** in JSON.

**Reasoning:** Admin uses a separate login path so we can throttle and monitor it independently. Same User collection.

---

## 4. Users / profile (customer)

| Method | Path | Purpose |
|---|---|---|
| GET | `/me` | Profile |
| PATCH | `/me` | name, phone |
| PATCH | `/me/password` | `{ currentPassword, newPassword }` |

---

## 5. Addresses

| Method | Path |
|---|---|
| GET | `/me/addresses` |
| POST | `/me/addresses` |
| PATCH | `/me/addresses/:id` |
| DELETE | `/me/addresses/:id` |
| POST | `/me/addresses/:id/default` |

Body: `{ label, fullName, phone, line1, line2, city, state, pincode }`

---

## 6. Categories (public)

| Method | Path |
|---|---|
| GET | `/categories` |
| GET | `/categories/:slug` |

Query: `flat=true` optional. Default returns tree (parent + children) for nav.

---

## 7. Products (public)

| Method | Path |
|---|---|
| GET | `/products` |
| GET | `/products/:slug` |

**List query:**

- `q` search
- `category` slug
- `cropType`
- `minPrice` `maxPrice` (paise)
- `inStock=true`
- `featured=true`
- `packUnit`
- `page` `limit` `sort`

**List item (card):** product fields + `priceFromPaise`, `primaryImage`, `averageRating`, `inStock`, `packCount`.

**Detail:** product + `variants[]` each with `availableQty` (not `reserved` internals) + images + specs + approved review summary.

Do **not** expose cost price or admin notes.

---

## 8. Search

`GET /search?q=&page=&limit=`

May alias to products with `q`. Kept as a named route for storefront analytics and future suggestions.

`GET /search/suggest?q=` — optional later; not required for v1.

---

## 9. Cart (customer)

| Method | Path |
|---|---|
| GET | `/cart` |
| POST | `/cart/items` | `{ variantId, quantity }` |
| PATCH | `/cart/items/:variantId` | `{ quantity }` |
| DELETE | `/cart/items/:variantId` |
| DELETE | `/cart` |
| POST | `/cart/coupon` | `{ code }` |
| DELETE | `/cart/coupon` |
| POST | `/cart/merge` | `{ items: [{ variantId, quantity }] }` guest merge after login |

**GET `/cart` response** includes server-computed `pricing` preview (subtotal, discount, shipping estimate, tax, total) using StoreSettings. Preview is not a guarantee; order create recomputes.

**422** if MOQ violated or inactive variant.

---

## 10. Wishlist (customer)

| Method | Path |
|---|---|
| GET | `/wishlist` |
| POST | `/wishlist` | `{ productId, variantId? }` |
| DELETE | `/wishlist/:productId` |

---

## 11. Orders (customer)

| Method | Path |
|---|---|
| POST | `/orders` | Place order from cart |
| GET | `/orders` | History |
| GET | `/orders/:id` | Detail + tracking |

**POST /orders body:** `{ addressId, notes? }`  
Optional: `{ couponCode }` if not already on cart.

**Behavior:**

1. Revalidate cart lines against stock, price, active flags.
2. Compute totals.
3. Create Order `pending_payment` + Payment `created`.
4. Create Razorpay order.
5. Return `{ order, razorpay: { keyId, orderId, amountPaise, currency } }`.
6. Do not empty the cart until payment captured (so a failed payment can retry). If a pending order exists for the same cart hash, reuse it (idempotency).

**GET list query:** `status`, `page`.

Customers cannot cancel via API after `packed` without admin. `POST /orders/:id/cancel` allowed only for `pending_payment` or `paid` before pack (business: paid cancel may need refund flow — v1: only `pending_payment`).

---

## 12. Payments

| Method | Path | Auth |
|---|---|---|
| POST | `/payments/verify` | Customer | Client-side success callback |
| POST | `/payments/webhook` | Razorpay signature | Source of truth |

**Verify body:** `{ razorpayOrderId, razorpayPaymentId, razorpaySignature }`

**Webhook:** raw body required for HMAC. Express must not parse JSON before signature check (use `express.raw` on this route).

Both paths call the same `finalizePaidOrder(orderId)` idempotent service.

---

## 13. Reviews (customer + public)

| Method | Path | Auth |
|---|---|---|
| GET | `/products/:slug/reviews` | Public | `status=approved` implied |
| POST | `/reviews` | Customer | `{ productId, orderId, rating, title?, body }` |

409 if duplicate. 422 if order not delivered or product not in order.

---

## 14. Banners (public)

`GET /banners?placement=home_hero`

Returns currently active, in-window banners.

---

## 15. Notifications (customer)

| Method | Path |
|---|---|
| GET | `/notifications` |
| POST | `/notifications/:id/read` |
| POST | `/notifications/read-all` |

---

## 16. Storefront settings (public subset)

`GET /storefront-config`

Returns non-secret StoreSettings: store name, support contacts, social, free-shipping threshold, maintenance flag. Used by footer and header.

---

## 17. Admin API

Prefix: `/api/v1/admin`. All require `role=admin`.

### 17.1 Dashboard

`GET /admin/analytics?from=&to=`

`data`: revenuePaise, orderCounts by status, newCustomers, lowStock[], topProducts[].

### 17.2 Products

| Method | Path |
|---|---|
| GET | `/admin/products` |
| POST | `/admin/products` |
| GET | `/admin/products/:id` |
| PATCH | `/admin/products/:id` |
| DELETE | `/admin/products/:id` | soft: `isActive=false` |

Multipart is **not** used for the product JSON. Images upload first.

### 17.3 Variants

| Method | Path |
|---|---|
| POST | `/admin/products/:id/variants` |
| PATCH | `/admin/variants/:id` |
| DELETE | `/admin/variants/:id` |

### 17.4 Inventory

| Method | Path |
|---|---|
| GET | `/admin/inventory` | query lowStock=true |
| PATCH | `/admin/inventory/:variantId` | `{ onHand, lowStockThreshold }` |

v1 set-absolute onHand (admin counted). Later: relative adjustments with ledger.

### 17.5 Categories

CRUD `/admin/categories` and `PATCH` sort.

### 17.6 Orders

| Method | Path |
|---|---|
| GET | `/admin/orders` |
| GET | `/admin/orders/:id` |
| PATCH | `/admin/orders/:id/status` | `{ status, tracking? }` |
| POST | `/admin/orders/:id/refund` | `{ amountPaise? }` |

Status machine enforced server-side.

### 17.7 Customers

`GET /admin/customers`  
`GET /admin/customers/:id`  
`PATCH /admin/customers/:id` `{ status }` block/unblock

No password return.

### 17.8 Coupons

CRUD `/admin/coupons`.

### 17.9 Banners

CRUD `/admin/banners`.

### 17.10 Reviews

`GET /admin/reviews?status=pending`  
`PATCH /admin/reviews/:id` `{ status, adminNote? }`

### 17.11 Media

`POST /admin/media` — multipart image, returns `{ publicId, url }`. Cloudinary signed upload from server (API secret never in browser).

### 17.12 Settings

`GET /admin/settings`  
`PATCH /admin/settings`

---

## 18. Error codes (stable)

| code | Meaning |
|---|---|
| `VALIDATION_ERROR` | Zod fail |
| `UNAUTHORIZED` | No/invalid token |
| `FORBIDDEN` | Role |
| `NOT_FOUND` | Missing |
| `CONFLICT` | Unique constraint |
| `STOCK_INSUFFICIENT` | Qty |
| `MOQ_NOT_MET` | Min qty |
| `COUPON_INVALID` | Expired/unusable |
| `PAYMENT_INVALID` | Signature or amount |
| `ORDER_STATE` | Illegal transition |
| `RATE_LIMITED` | 429 |

---

## 19. Rate limits (planning)

| Scope | Budget (starting point) |
|---|---|
| Public GET catalogue | generous (e.g. 120/min/IP) |
| Login | 5/min/IP/email |
| Register | 5/min/IP |
| Place order | 10/min/user |
| Webhook | no customer limit; verify signature |

Implement with `express-rate-limit` in-memory v1; Redis later if multi-process.

---

## 20. Versioning policy

Breaking changes increment `/v2`. Additive fields are compatible. Deprecate in docs before removal.

---

## 21. Out of API v1

- GraphQL
- Bulk CSV import (nice admin later)
- Public user profiles
- WebSockets for live stock
