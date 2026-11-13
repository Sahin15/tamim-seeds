# Performance Audit

---

## 1. Backend

### PF-1 — N+1 queries in product listing (High)

`loadProductCards()` in `backend/src/modules/products/catalog.service.js`:

```js
const products = await Product.find(query)...limit(limit).lean()   // 1 query
for (const p of products) {
  const variants = await getVariantsWithStock(p._id)               // 2 queries EACH
}
```

`getVariantsWithStock` issues one `ProductVariant.find` plus one `Inventory.find`. A 24-product page therefore costs **49 round trips**. This runs on the homepage, shop, category, search and wishlist.

Fix: batch — one `ProductVariant.find({ productId: { $in: ids } })` and one `Inventory.find({ variantId: { $in: variantIds } })`, then group in memory. Same pattern already used correctly in `landing.routes.js` and the new admin product list, so the codebase has the answer internally.

### PF-2 — `inStock` filter breaks pagination and totals (High)

```js
for (const p of products) { ...; if (inStock && !card.inStock) continue; cards.push(card) }
return { items: cards, total: inStock ? cards.length : total }
```

Filtering happens **after** the database page slice. A page can return fewer than `limit` items, `total` reports only the current page's count, and page 2 may repeat or skip products. Fix with an aggregation `$lookup` on inventory, or maintain a denormalised `inStock` flag on `Product` updated at capture and admin stock edits.

### PF-3 — Unbounded queries (High)

| Location | Query |
|---|---|
| `GET /admin/analytics` | `Order.find({ status: { $in: paid } })` — **every paid order, ever**, then reduced in JS |
| `GET /admin/analytics` | `Inventory.find().populate('variantId')` — every row |
| `crud().get('/')` | `Model.find(filter).sort().lean()` — no limit, for blog, guides, testimonials, banners, **coupons**, contact messages |
| `GET /admin/customers` | `User.find({ role: 'customer' })` — every customer |
| `GET /admin/products` | `Product.find()` + all variants + all inventory |
| `GET /admin/reviews` | every review with two populates |

All fine at 50 orders. All fail at 50,000. Revenue and status counts should be `$group` aggregations, not JS reductions over full collections.

### PF-4 — Wishlist N+1 (Medium)

`wishlistRouter.get('/')` loops items and issues `Product.findById` + `getVariantsWithStock` per entry — three queries per wishlist item.

### PF-5 — `requireAuth` DB lookup per request (Medium)

Every authenticated request runs `User.findById`. Correct for instant blocking, but it is the highest-frequency query in the system. Consider a short-TTL cache or a `tokenVersion` claim if this shows up in profiling.

### PF-6 — Index coverage (Medium)

Present and appropriate: `Product{slug uniq, categoryId, cropType, isFeatured, isActive, text}`, `ProductVariant{sku uniq, productId}`, `Inventory{variantId uniq}`, `Order{orderNumber uniq, userId, status}`, `Payment{orderId uniq, razorpayOrderId}`, `Review{(productId,userId) uniq}`, `RefreshToken{tokenHash uniq, expiresAt TTL}`, `Cart{userId uniq}`, `Wishlist{userId uniq}`.

Missing for actual query patterns:
- `Order{ userId: 1, createdAt: -1 }` — order history sort
- `Order{ status: 1, createdAt: -1 }` — admin list and the stale-order cron
- `Product{ isActive: 1, isFeatured: -1, createdAt: -1 }` — the default listing sort
- `Coupon{ isActive: 1, endsAt: 1 }` — `/active-offers`
- `Review{ productId: 1, status: 1 }` — approved reviews per product

No unnecessary indexes were found.

### PF-7 — Health check does not check health (Low)

`GET /api/health` returns a hardcoded `db: 'up'`. It will report healthy while Mongo is down, defeating any load-balancer or uptime probe.

---

## 2. Frontend

### PF-8 — No code splitting (High)

No `React.lazy` or `Suspense` anywhere in either SPA. Every route — including the large campaign landing page — is in the initial bundle. Route-level lazy loading is a one-line-per-route change with an immediate first-load benefit, which matters on Indian mobile networks.

### PF-9 — Image handling (High)

- No `width`/`height` on any image → cumulative layout shift.
- `loading="lazy"` on roughly 3 of ~16 images.
- No `srcset`/`sizes` — the full-size hero is downloaded on a 360px phone.
- JPEG only; no WebP/AVIF.
- Demo images are 80–300 KB each, unoptimised.
- **Hardcoded `http://127.0.0.1:4000/demo/*.jpg`** in `HomePage.jsx`, `ProductCard.jsx` and `CampaignLandingPage.jsx` — broken and mixed-content in production, and `ProductCard`'s `onError` fallback retries the same dead URL.

### PF-10 — Redundant API calls (Medium)

`CheckoutPage` calls `/cart/merge` on mount and again in `placeOrder`, each possibly followed by `/cart/coupon` — up to four requests before the order. `HomePage` fires six parallel queries with no skeletons, so the page assembles in visible stages.

### PF-11 — No pagination on shop (Medium)

Hard `limit: 24`. Beyond 24 products, the rest of the catalogue is unreachable — a correctness bug as well as a performance choice.

### PF-12 — Query cache configuration (Good, minor)

`staleTime: 60_000`, `retry: 1`, `refetchOnWindowFocus: false` is a sensible default. Cart and inventory-sensitive data arguably want a shorter `staleTime`.

### PF-13 — No loading skeletons (Medium)

Content pops in. Combined with no image dimensions, the perceived performance is worse than the actual performance.

---

## 3. Bundle inventory

Frontend dependencies: React 18, React Router 6, TanStack Query 5, Zustand 5, Axios, Zod, React Hook Form, `@hookform/resolvers`, `react-helmet-async`, **framer-motion**, **lucide-react**.

- `framer-motion` is the heaviest item. It is used meaningfully on the campaign landing page and lightly elsewhere. Keep it, but load it only where used once code splitting lands.
- `lucide-react` tree-shakes per icon with named imports — currently used correctly.
- `admin/` also ships React Hook Form and Zod but **imports neither** — dead weight.

---

## 4. Priority

| Fix | Effort | Payoff |
|---|---|---|
| Batch the N+1 in `loadProductCards` | Low | High — affects every listing page |
| Route-level `React.lazy` | Low | High — first-load time |
| Image `width`/`height` + `loading="lazy"` everywhere | Low | High — CLS and LCP |
| Remove hardcoded `127.0.0.1` image URLs | Low | High — correctness in production |
| Paginate admin list endpoints | Low | High — prevents future outage |
| Aggregate analytics instead of loading all orders | Medium | High |
| Fix `inStock` pagination | Medium | High |
| Add the five missing compound indexes | Low | Medium |
| Add shop pagination UI | Medium | Medium |
| WebP + `srcset` | Medium | Medium |
| Real health check | Low | Medium |

## 5. Acceptance criteria

- [ ] A 24-product listing costs ≤ 3 database queries.
- [ ] No admin endpoint can return an unbounded collection.
- [ ] Initial JS transfer for `/` is under 200 KB gzipped.
- [ ] Every image has explicit dimensions and lazy loading below the fold.
- [ ] No `127.0.0.1` URL exists in any shipped bundle.
- [ ] `/api/health` fails when MongoDB is unreachable.
- [ ] Lighthouse mobile performance ≥ 80 on home and PDP.
