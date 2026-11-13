# Database Audit

Mongoose 8. All schemas use `{ timestamps: true }`. Money is stored as **integer paise** throughout — no floats anywhere.

---

## 1. Schema inventory

| Model | Key fields | Indexes | Assessment |
|---|---|---|---|
| `User` | name, email(uniq, lowercase), phone, passwordHash(`select:false`), role, status, lastLoginAt | email unique | **Good** |
| `RefreshToken` | userId, tokenHash(uniq), expiresAt | userId, tokenHash uniq, **TTL on expiresAt** | **Good** |
| `Category` | name, slug(uniq), description, image, sortOrder, showOnHome, isActive | slug uniq | Good |
| `Product` | name, slug(uniq), categoryId, cropType, seedVariety, images[], specifications[], badges[], isFeatured, isActive, averageRating, reviewCount, seo | slug uniq, categoryId, cropType, isFeatured, isActive, **text index** | Good |
| `ProductVariant` | productId, sku(uniq), packLabel, packQty, packUnit, **weightGrams**, pricePaise, compareAtPaise, minOrderQty, maxOrderQty, isActive | sku uniq, productId | Good; `weightGrams` unused |
| `Inventory` | variantId(uniq), onHand, **reserved**, lowStockThreshold, `available` virtual | variantId uniq | **`reserved` never written** |
| `Cart` | userId(uniq), items[{variantId, quantity}], couponCode | userId uniq | Good |
| `Wishlist` | userId(uniq), items[{productId, variantId}] | userId uniq | Good |
| `Address` | userId, label, fullName, phone, line1/2, city, state, pincode, country, isDefault | userId | Good |
| `Order` | orderNumber(uniq), userId, status, items[] snapshot, shippingAddress snapshot, pricing, tracking, statusHistory[], adminNotes(`select:false`), timestamps | orderNumber uniq, userId, status | Good design, missing compounds |
| `Counter` | atomic order numbering | — | Good |
| `Payment` | orderId(uniq), userId, provider, status, amountPaise, razorpayOrderId, razorpayPaymentId, signature, mock, refunds[] | orderId uniq, razorpayOrderId | Good |
| `Coupon` | code(uniq, uppercase), type, value, min/max, startsAt, endsAt, usageLimit, usedCount, perUserLimit, productIds[], isActive | code uniq | Good |
| `Review` | productId, userId, orderId, rating, title, body, status | **(productId, userId) unique** | **Good** |
| `Banner` | title, subtitle, image, href, cta, placement(enum), sortOrder, startsAt, endsAt, isActive | — | Needs `placement` index |
| `BlogPost` / `CropGuide` | title, slug(uniq), excerpt, body, coverUrl, isPublished | slug uniq | Good |
| `Testimonial` | name, location, quote, photoUrl, sortOrder, isActive | — | Fine (small) |
| `ContactMessage` | name, email, phone, subject, message | — | Needs a `status` field |
| `Notification` | userId, channel, template, title, body, data, status, readAt | userId | Good |
| `StoreSettings` | singleton `key:'default'`, store info, shipping, GST, hero, stats, social, HTML blocks | key uniq | Good |
| `LandingPage` | singleton `key:'ads-campaign'`, full CMS field set | key uniq | Good |

---

## 2. Strengths

1. **Order snapshotting.** `items[]` and `shippingAddress` are copies, not references. Catalogue and address edits cannot corrupt historical orders. This is the single most important modelling decision in an e-commerce schema and it is correct.
2. **Paise integers.** No `Number` float money anywhere.
3. **Security-conscious field selection.** `passwordHash` and `adminNotes` are `select: false`.
4. **TTL index on refresh tokens.** Expired sessions self-clean.
5. **Unique compound on reviews.** Duplicate reviews are impossible at the database level.
6. **Singleton pattern** for settings and landing page via a unique `key` — simple and effective.
7. **Separate `Payment` collection** rather than embedding payment state in `Order`.
8. **Atomic counter** for order numbers.
9. **Virtual `available`** on `Inventory` — the right abstraction, even though it is bypassed in practice.

---

## 3. Findings

| ID | Finding | Severity |
|---|---|---|
| DB-1 | **`Inventory.reserved` is never written.** Reservation is modelled and unimplemented | **Critical** |
| DB-2 | Capture uses **transactions**, which fail on standalone MongoDB (verified). No conditional-update fallback | **Critical** |
| DB-3 | **No soft delete anywhere.** `crud()` hard-deletes categories, banners, coupons, posts. Deleting a category orphans products; deleting a coupon breaks historical order references | High |
| DB-4 | **No stock ledger.** Stock movements leave no trail | High |
| DB-5 | **No referential integrity on delete.** No pre-delete hooks or dependency checks | High |
| DB-6 | Missing compound indexes for real query patterns (below) | Medium |
| DB-7 | `Order.items.sku` is written as `''` in `POST /orders` — the SKU is available and discarded | Medium |
| DB-8 | `ProductVariant.weightGrams` defaults to `0` and is never set — blocks weight-based shipping | Medium |
| DB-9 | `Product.seo` exists with no admin UI | Medium |
| DB-10 | No lot/batch, germination % or expiry on variants — **material for a seed business and often regulated** | High (domain) |
| DB-11 | `ContactMessage` has no `status`/`handled` field — the inbox cannot be worked | Medium |
| DB-12 | `Banner.placement` is queried on every homepage load with no index | Low |
| DB-13 | No `Shipment` model | High (blocks delivery) |
| DB-14 | No `Serviceability` (pincode) collection | High |
| DB-15 | No `AuditLog` for admin actions | Medium |
| DB-16 | `Notification` has no TTL — grows forever | Low |
| DB-17 | Text index excludes `sku` and `description` | Medium |
| DB-18 | `Review` has no `isVerifiedPurchase` flag (it is implied by the order gate but not stored) | Low |
| DB-19 | Admin `PATCH` routes use `findByIdAndUpdate` **without `runValidators: true`** in several places, so schema validation is skipped on update | Medium |

---

## 4. Recommended indexes

Based on queries that actually exist in the codebase — no speculative indexes:

```js
Order.index({ userId: 1, createdAt: -1 })        // GET /orders history
Order.index({ status: 1, createdAt: -1 })        // admin list + stale-order cron
Product.index({ isActive: 1, isFeatured: -1, createdAt: -1 })  // default listing sort
Coupon.index({ isActive: 1, endsAt: 1 })         // GET /active-offers
Review.index({ productId: 1, status: 1 })        // approved reviews per product
Banner.index({ placement: 1, isActive: 1, sortOrder: 1 })      // homepage
Notification.index({ userId: 1, createdAt: -1 })  // notification list
```

Extend the text index to cover SKU-style search:
```js
productSchema.index({ name: 'text', seedVariety: 'text', cropType: 'text',
                      shortDescription: 'text', description: 'text' })
// plus a separate non-text index on ProductVariant.sku for exact lookups
```

---

## 5. Dangerous query patterns

| Query | Problem |
|---|---|
| `Order.find({ status: { $in: paidStatuses } })` in analytics | Full collection into Node memory |
| `Inventory.find().populate('variantId')` in analytics | Full collection + N populates |
| `Model.find(filter).sort().lean()` in `crud()` | No limit on six collections |
| `User.find({ role: 'customer' })` | Every customer |
| `loadProductCards` per-product variant/inventory queries | N+1 |
| `Inventory.findOneAndUpdate({variantId}, {onHand})` | Blind set — lost update under concurrency |

---

## 6. Data lifecycle gaps

- **In-memory database in development.** `MONGODB_URI=memory` means every restart wipes all data and re-seeds. Fine for demos, but no developer can build a multi-day workflow on it. A local `mongod` (ideally a single-node replica set, which also fixes DB-2) should be the default.
- **No backup or restore procedure documented.**
- **No migration strategy.** Schema changes rely on Mongoose defaults; there is no migration runner for backfills such as populating `weightGrams` or `Order.items.sku`.

## 7. Acceptance criteria

- [ ] `reserved` is incremented and decremented by real code paths.
- [ ] Stock mutations use conditional atomic updates and work without transactions.
- [ ] Categories, coupons and banners are archived, not hard-deleted.
- [ ] Every stock change writes a ledger row.
- [ ] The seven recommended indexes exist and are used (verified with `explain`).
- [ ] No route loads an entire collection into memory.
- [ ] All admin updates run with `runValidators: true`.
- [ ] Local development runs against a persistent single-node replica set.
