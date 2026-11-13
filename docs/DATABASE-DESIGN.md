# Tamim Seeds — Database Design

**Database:** MongoDB Atlas  
**ODM:** Mongoose  
**Database name:** `tamimseeds`

---

## 1. Design principles

1. **Catalogue is referenced; orders are snapshotted.** Product price can change tomorrow; a paid order must still show what the customer paid.
2. **Variant is the SKU.** Inventory and cart lines point at `ProductVariant`.
3. **Money is integer paise** (`Number`, integer). ₹199.00 → `19900`. Never IEEE floats for currency.
4. **Soft deletes** for products, categories, users (block), coupons: `deletedAt` or `isActive`. Orders are never deleted.
5. **Every business document** has `createdAt` and `updatedAt` (Mongoose timestamps).
6. **Indexes follow queries**, not guesswork. Listed below per collection.
7. **Avoid unbounded arrays on hot documents.** Cart lines, order items, and addresses are either modest subdocs (addresses, order items) or separate collections when they grow (notifications).

---

## 2. Relationship map

```
User 1 ──< Address
User 1 ── 1 Cart
User 1 ── 1 Wishlist
User 1 ──< Order ──< OrderItem (embedded)
User 1 ──< Review
User 1 ──< Notification
Order 1 ── 1 Payment  (or 1──< if retries; v1 one Payment doc, many gateway attempts inside)

Category 1 ──< Product
Product 1 ──< ProductVariant
ProductVariant 1 ── 1 Inventory
Product 1 ──< Review

Coupon * ── used by Order (code snapshotted)

Banner, StoreSettings: singleton or few docs, no parent
```

**Why OrderItem is embedded:** An order has a bounded number of lines. Atomic read of the full order is the common case. No extra join for history pages.

**Why Inventory is a separate collection (not fields on variant):** Allows stock movements / ledger later (`InventoryLedger`) without rewriting variant commerce fields. v1 Inventory is 1:1 with variant; ledger is optional Phase 3.

**Why Address is a collection (not only embedded on User):** Checkout selects an address by id; orders snapshot the address. Users can CRUD addresses without rewriting the user document concurrently with cart updates.

---

## 3. Enums

Use string enums in Mongoose. Keep them in a shared `constants/enums.js` when code exists.

| Domain | Values |
|---|---|
| `User.role` | `customer`, `admin` |
| `User.status` | `active`, `blocked` |
| `Order.status` | `pending_payment`, `paid`, `confirmed`, `packed`, `shipped`, `delivered`, `cancelled`, `refunded`, `partially_refunded` |
| `Payment.status` | `created`, `authorized`, `captured`, `failed`, `refunded` |
| `Payment.method` | `razorpay` (extend later: `cod`) |
| `Coupon.type` | `percentage`, `fixed` |
| `Review.status` | `pending`, `approved`, `rejected` |
| `Banner.placement` | `home_hero`, `home_mid`, `category_strip` |
| `Notification.channel` | `in_app`, `email`, `sms`, `whatsapp` |
| `Notification.status` | `queued`, `sent`, `failed`, `read` |
| `PackUnit` | `g`, `kg`, `seeds`, `packet` |
| `Inventory.reason` (future ledger) | `sale`, `restock`, `adjustment`, `cancel` |

Status transitions for orders are one-directional except `cancelled` from unpaid/unshipped, and refund states from paid/delivered. Enforce in the order service, not only in the UI.

---

## 4. Collections

Field types are Mongoose-oriented. `ObjectId` references use the names below.

### 4.1 User

```
User
  _id
  name                  String, required, trim
  email                 String, unique sparse, lowercase
  phone                 String, unique sparse  (E.164 or 10-digit IN stored consistently)
  passwordHash          String, required, select: false
  role                  enum, default customer
  status                enum, default active
  emailVerifiedAt       Date?
  lastLoginAt           Date?
  createdAt, updatedAt
```

**Indexes:** unique `email`; unique `phone`; `{ role: 1, createdAt: -1 }` for admin lists.

**Reasoning:** Sparse unique lets us require email **or** phone over time. v1 should still collect both at register if possible; email is the login identifier unless product later switches to OTP.

Do not store plaintext passwords, tokens, or GST of customers here.

---

### 4.2 Address

```
Address
  _id
  userId                ObjectId → User, required
  label                 String  (Home, Farm, Shop)
  fullName              String
  phone                 String
  line1, line2          String
  city, state           String
  pincode               String  (6-digit IN)
  country               String, default IN
  isDefault             Boolean
  createdAt, updatedAt
```

**Indexes:** `{ userId: 1, isDefault: 1 }`.

**Order snapshot:** copy these fields into `Order.shippingAddress` at placement so edits do not rewrite old invoices.

---

### 4.3 Category

```
Category
  _id
  name                  String
  slug                  String unique
  parentId              ObjectId → Category | null
  description           String
  image                 { publicId, url, alt }
  seo                   { title, description }
  sortOrder             Number
  isActive              Boolean
  createdAt, updatedAt
```

**Indexes:** unique `slug`; `{ parentId: 1, sortOrder: 1 }`; `{ isActive: 1 }`.

**Hierarchy:** max one parent (two levels: Crop group → crop). Deeper trees are unused complexity for a seed catalogue.

---

### 4.4 Product

```
Product
  _id
  name                  String
  slug                  String unique
  brand                 String, default "Tamim Seeds"
  categoryId            ObjectId → Category
  cropType              String   indexed  (Tomato, Chilli, Paddy…)
  seedVariety           String            (hybrid / OP / named variety)
  shortDescription      String
  description           String   (Markdown or sanitized HTML — one choice in DECISIONS)
  specifications        [{ key, value }]
  images                [{ publicId, url, alt, sortOrder, isPrimary }]
  seo                   { title, description, ogImage }
  isFeatured            Boolean
  isActive              Boolean
  publishedAt           Date?
  averageRating         Number   default 0
  reviewCount           Number   default 0
  createdAt, updatedAt
```

SKU, price, stock, pack sizes, MOQ **do not** live here.

**Indexes:**

- unique `slug`
- `{ categoryId: 1, isActive: 1 }`
- `{ cropType: 1, isActive: 1 }`
- `{ isFeatured: 1, isActive: 1 }`
- text: `{ name: "text", seedVariety: "text", cropType: "text", shortDescription: "text" }` with weights (name highest)

**Denormalised rating:** updated when a review is approved/rejected. Avoids `$lookup` on every listing.

---

### 4.5 ProductVariant

```
ProductVariant
  _id
  productId             ObjectId → Product
  sku                   String unique
  packLabel             String          ("100 g", "1 kg")
  packQty               Number
  packUnit              enum PackUnit
  weightGrams           Number          (shipping slabs)
  pricePaise            Number
  compareAtPaise        Number?         (strikethrough)
  minOrderQty           Number default 1
  maxOrderQty           Number?
  isActive              Boolean
  createdAt, updatedAt
```

**Indexes:** unique `sku`; `{ productId: 1, isActive: 1 }`.

**Invariant:** `compareAtPaise` if set must be `>` `pricePaise`. Enforce in Zod + service.

---

### 4.6 Inventory

```
Inventory
  _id
  variantId             ObjectId → ProductVariant, unique
  onHand                Number  ≥ 0
  reserved              Number  ≥ 0  default 0  (unused in v1 checkout, kept for later holds)
  lowStockThreshold     Number  default 10
  trackInventory        Boolean default true
  updatedAt, createdAt
```

**Available** = `onHand - reserved` (computed in service, not stored, to avoid drift).

**Indexes:** unique `variantId`; `{ onHand: 1 }` optional for low-stock queries together with threshold (better: query `onHand <= lowStockThreshold` in aggregation).

---

### 4.7 Cart

```
Cart
  _id
  userId                ObjectId → User, unique
  items                 [{
                          variantId    ObjectId → ProductVariant
                          quantity     Number
                          addedAt      Date
                        }]
  couponCode            String?
  updatedAt, createdAt
```

**Indexes:** unique `userId`.

**Guest carts** are not stored in Mongo in v1 (Zustand + `localStorage`). Merge on login.

Cap `items.length` (e.g. 50) in the service.

---

### 4.8 Wishlist

```
Wishlist
  _id
  userId                ObjectId unique
  items                 [{
                          productId    ObjectId → Product
                          variantId    ObjectId? → ProductVariant
                          addedAt      Date
                        }]
  updatedAt, createdAt
```

Wishlist is **product-first** with optional variant (pack preference). Unique `(productId)` per wishlist.

---

### 4.9 Order

```
Order
  _id
  orderNumber           String unique   (e.g. TS-2026-000123)
  userId                ObjectId → User
  status                enum
  items                 [ OrderItem ]   // embedded, see 4.10
  shippingAddress       { snapshot of Address fields }
  pricing               {
                          subtotalPaise
                          discountPaise
                          shippingPaise
                          taxPaise
                          totalPaise
                          couponCode?
                          couponType?
                        }
  notes                 String?         (customer)
  adminNotes            String?         select false / admin only
  placedAt              Date
  paidAt                Date?
  cancelledAt           Date?
  cancelReason          String?
  shippedAt             Date?
  deliveredAt           Date?
  tracking              { carrier, awb, url }
  statusHistory         [{ status, at, byUserId? }]
  createdAt, updatedAt
```

**Indexes:** unique `orderNumber`; `{ userId: 1, createdAt: -1 }`; `{ status: 1, createdAt: -1 }`; `{ createdAt: -1 }` admin; `{ paidAt: -1 }` analytics.

**orderNumber:** generated atomically (counters collection or `YYYY` + padded sequence). Do not use `_id` in customer communication.

---

### 4.10 OrderItem (embedded)

```
OrderItem
  productId             ObjectId        (reference for links)
  variantId             ObjectId
  name                  String          snapshot
  slug                  String
  sku                   String
  packLabel             String
  imageUrl              String
  quantity              Number
  unitPricePaise        Number          after discount split if any
  lineTotalPaise        Number
```

No separate `order_items` collection in v1.

---

### 4.11 Payment

```
Payment
  _id
  orderId               ObjectId → Order unique
  userId                ObjectId
  provider              String  default razorpay
  status                enum
  amountPaise           Number
  currency              String  default INR
  razorpayOrderId       String index
  razorpayPaymentId     String?
  razorpaySignature     String?
  webhookEvents         [{ event, payloadId, at }]  // ids only, not full payload dump forever
  failureReason         String?
  refunds               [{ refundId, amountPaise, at, status }]
  raw                   Mixed?          optional, short retention
  createdAt, updatedAt
```

**Indexes:** unique `orderId`; `{ razorpayOrderId: 1 }`; `{ status: 1 }`.

Idempotency: webhook handler keys on `razorpayPaymentId` / event id so double delivery does not double-stock-decrement.

---

### 4.12 Coupon

```
Coupon
  _id
  code                  String unique uppercase
  type                  enum
  value                 Number   // percent 1-100 or paise for fixed
  minSubtotalPaise      Number default 0
  maxDiscountPaise      Number?
  startsAt, endsAt      Date
  usageLimit            Number?  // global
  usedCount             Number default 0
  perUserLimit          Number default 1
  productIds            [ObjectId]  empty = all
  isActive              Boolean
  createdAt, updatedAt
```

**Indexes:** unique `code`; `{ isActive: 1, startsAt: 1, endsAt: 1 }`.

Increment `usedCount` only when an order becomes `paid`, and decrement on cancel-before-fulfilment if business rules say so (decide in service: v1 increment on pay only).

---

### 4.13 Review

```
Review
  _id
  productId             ObjectId
  userId                ObjectId
  orderId               ObjectId
  rating                Number 1-5
  title                 String?
  body                  String
  status                enum default pending
  adminNote             String?
  createdAt, updatedAt
```

**Indexes:** unique `{ productId: 1, userId: 1 }`; `{ productId: 1, status: 1, createdAt: -1 }`.

---

### 4.14 Banner

```
Banner
  _id
  title                 String
  image                 { publicId, url, alt }
  href                  String?         internal path or URL
  placement             enum
  sortOrder             Number
  startsAt, endsAt      Date?
  isActive              Boolean
  createdAt, updatedAt
```

**Indexes:** `{ placement: 1, isActive: 1, sortOrder: 1 }`.

---

### 4.15 Notification

```
Notification
  _id
  userId                ObjectId
  channel               enum
  template              String          (order_paid, order_shipped, …)
  title                 String
  body                  String
  data                  Mixed           { orderId }
  status                enum
  readAt                Date?
  createdAt, updatedAt
```

**Indexes:** `{ userId: 1, createdAt: -1 }`; `{ userId: 1, status: 1 }`.

TTL optional on old `read` in-app notifications (e.g. 90 days) via Atlas TTL index on `createdAt` **only if** product agrees to drop history.

---

### 4.16 StoreSettings

Singleton: `key: "default"` unique.

```
StoreSettings
  key                   String unique default default
  storeName             String
  legalName             String          Nur International
  supportEmail          String
  supportPhone          String
  gstin                 String?
  defaultHsn            String?
  defaultGstRateBps     Number          (500 = 5.00%; basis points)
  address               { … }
  shipping              {
                          freeAbovePaise
                          defaultPaise
                          slabs? [{ maxWeightGrams, paise }]
                        }
  seo                   { defaultTitle, defaultDescription }
  social                { instagram, facebook, youtube, whatsapp }
  checkout              { guestCheckout: false }  // v1 registered checkout
  maintenanceMode       Boolean
  updatedAt, createdAt
```

---

### 4.17 Counter (supporting)

```
Counter
  _id                   String   ("order")
  seq                   Number
```

Used for `orderNumber`. `findOneAndUpdate` with `$inc`.

---

### 4.18 RefreshToken (supporting)

```
RefreshToken
  _id
  userId                ObjectId
  tokenHash             String unique
  expiresAt             Date
  createdAt
```

TTL index on `expiresAt`.

---

## 5. Query patterns → indexes (summary)

| Query | Index |
|---|---|
| Product PDP by slug | `products.slug` unique |
| Listing by category | `categoryId + isActive` |
| Search | text index |
| Admin SKU lookup | `variants.sku` |
| Cart load | `carts.userId` |
| My orders | `orders.userId + createdAt` |
| Admin orders by status | `status + createdAt` |
| Payment webhook | `payments.razorpayOrderId` |
| Reviews on PDP | `productId + status + createdAt` |

---

## 6. Transactions

Use MongoDB multi-document transactions **only** for:

- Payment captured: Payment update + Order status + Inventory decrement + Coupon `usedCount`.

Atlas replica set (default) supports this. Keep the transaction short. Do not wrap HTTP Razorpay calls inside the transaction.

---

## 7. Future-proofing without implementing now

| Later need | How the schema already allows it |
|---|---|
| Stock ledger | New `InventoryMovement` collection keyed by `variantId` |
| Multi-warehouse | `Inventory.warehouseId` |
| COD | `Payment.method` + order status `confirmed` unpaid |
| Dealer prices | `ProductVariant.dealerPricePaise` or price lists |
| i18n | `Product.i18n.hi` subdoc |
| Variants as seed treatment / lot | extra fields on variant; lot tracking as new collection |

Do not add these fields until a real requirement lands.

---

## 8. Seed / reference data (planning)

When implementation starts, seed:

- Admin user (from env, never commit password).
- Root categories aligned to Tamim catalogue (vegetables, field crops, etc. — confirmed with Nur International).
- Default `StoreSettings`.
