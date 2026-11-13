# API Audit

Base: `/api/v1`. Envelope: `{ data }` for single, `{ data, meta }` for lists, `{ error: { code, message, details } }` for failures. Consistent across every route — **good**.

Legend — **V**: Zod validated · **Auth**: required · **Role**

---

## 1. Endpoint inventory

### Auth — `/auth`
| Method | Path | Auth | V | Notes | Risk |
|---|---|---|---|---|---|
| POST | `/register` | – | ✅ | Rate-limited 10/min | OK |
| POST | `/login` | – | ✅ | Customer only; 20/min | OK |
| POST | `/admin/login` | – | ✅ | Admin only; 10/min | OK |
| POST | `/refresh` | cookie | – | Rotates token | **No rate limit** |
| POST | `/logout` | ✅ | – | Deletes stored token | OK |
| GET | `/me` | ✅ | – | | OK |
| PATCH | `/me` | ✅ | ✅ | name, phone | OK |
| PATCH | `/me/password` | ✅ | ✅ | Verifies current | OK |
| — | **forgot / reset password** | | | **MISSING** | High |
| — | **verify email** | | | **MISSING** | Medium |

### Catalogue
| Method | Path | Auth | V | Notes | Risk |
|---|---|---|---|---|---|
| GET | `/categories` | – | – | `?home=1` | OK |
| GET | `/categories/:slug` | – | – | | OK |
| GET | `/products` | – | – | q, category, cropType, featured, inStock, sort, page, limit≤50 | N+1; `inStock` breaks paging |
| GET | `/products/:slug` | – | – | | N+1 |
| GET | `/search` | – | – | Same router as products | No SKU in text index |

### Cart — `/cart` *(all `requireAuth`)*
| Method | Path | V | Notes |
|---|---|---|---|
| GET | `/` | – | Server-authoritative pricing |
| POST | `/items` | ✅ | Stock + MOQ checked; 50-line cap |
| PATCH | `/items/:variantId` | ✅ | Stock + MOQ checked |
| DELETE | `/items/:variantId` | – | |
| DELETE | `/` | – | Clears cart + coupon |
| POST | `/coupon` | ✅ | Full validation | **No rate limit** |
| DELETE | `/coupon` | – | |
| POST | `/merge` | ✅ | Clamps to available stock |

### Addresses / Wishlist — *(all `requireAuth`, ownership enforced)*
`GET/POST /me/addresses`, `PATCH/DELETE /me/addresses/:id`, `POST /me/addresses/:id/default`, `GET/POST /wishlist`, `DELETE /wishlist/:productId` — **all clean.**

### Orders & payments
| Method | Path | Auth | V | Notes | Risk |
|---|---|---|---|---|---|
| POST | `/orders` | ✅ | ✅ | Body only `{addressId, notes}` | No reservation; no idempotency key |
| GET | `/orders` | ✅ | – | Paginated, own only | OK |
| GET | `/orders/:id` | ✅ | – | Ownership enforced | OK |
| POST | `/orders/:id/cancel` | ✅ | – | `pending_payment` only | OK |
| POST | `/track-order` | – | ✅ | orderNumber + phone/email | **PII leak, no rate limit, substring phone match** |
| POST | `/payments/verify` | ✅ | ✅ | HMAC in live mode; idempotent | **No rate limit** |
| POST | `/payments/webhook` | – | – | No signature, no raw body | **CRITICAL** |

### Content & reviews
| Method | Path | Auth | V | Risk |
|---|---|---|---|---|
| GET | `/storefront-config` | – | – | OK |
| GET | `/active-offers` | – | – | Exposes all active coupons publicly |
| GET | `/banners` | – | – | OK |
| GET | `/testimonials` | – | – | OK |
| GET | `/blog`, `/blog/:slug` | – | – | Unbounded list |
| GET | `/crop-guide`, `/crop-guide/:slug` | – | – | Unbounded list |
| POST | `/contact` | – | ✅ | **No rate limit, no captcha** |
| GET | `/products/:slug/reviews` | – | – | Approved only | OK |
| POST | `/reviews` | ✅ | ✅ | Delivered-order gated, dedup indexed | **Good** |
| GET | `/notifications` | ✅ | – | Capped at 50 | OK |
| POST | `/notifications/:id/read` | ✅ | – | Scoped by user | OK |
| GET | `/landing-page` | – | – | 404 when unpublished | OK |

### Admin *(all `requireAuth + requireAdmin`)*
| Method | Path | V | Risk |
|---|---|---|---|
| GET/POST/PATCH/DELETE | `/admin/categories` | POST/PATCH ✅ | Delete orphans products |
| GET | `/admin/products` | – | Unbounded |
| POST | `/admin/products` | ✅ | OK |
| PATCH | `/admin/products/:id` | **❌** | Mass assignment |
| POST | `/admin/products/:id/variants` | ✅ | OK |
| PATCH | `/admin/products/variants/:id` | **❌** | Mass assignment |
| GET | `/admin/inventory` | – | Unbounded; `?lowStock=1` |
| PATCH | `/admin/inventory/:variantId` | ✅ | Blind set, not `$inc` |
| GET | `/admin/orders`, `/:id` | – | Paginated |
| PATCH | `/admin/orders/:id/status` | ✅ enum only | **No transition validation** |
| POST | `/admin/orders/:id/refund` | ✅ | No provider call, no restock, no cap |
| GET/PATCH | `/admin/settings` | **❌** | Mass assignment |
| CRUD | `/admin/blog`, `/crop-guides`, `/testimonials`, `/banners`, `/coupons`, `/contact-messages` | **❌** | Mass assignment; unbounded lists |
| GET/PATCH | `/admin/reviews` | PATCH ✅ | Recomputes ratings |
| GET/PATCH | `/admin/customers` | PATCH ✅ | OK |
| GET | `/admin/analytics` | – | **Loads all orders into memory** |
| GET/PUT | `/admin/landing-page` | – | Strips `_id`/`key`; `runValidators: true` |

---

## 2. Cross-cutting findings

| ID | Finding | Severity |
|---|---|---|
| API-1 | Webhook has no signature verification | **Critical** |
| API-2 | Eight admin write paths bypass Zod | High |
| API-3 | Rate limiting on 3 of ~60 endpoints; no global fallback | High |
| API-4 | `/track-order` returns full PII behind a substring phone match with no throttle | High |
| API-5 | No `Idempotency-Key` on `POST /orders` (specified in `docs/API-SPEC.md`, unimplemented) | Medium |
| API-6 | Admin list endpoints return unbounded collections | Medium |
| API-7 | `PATCH /admin/orders/:id/status` validates the enum but not the transition | High |
| API-8 | `/active-offers` exposes every active coupon | Medium |
| API-9 | No API versioning strategy beyond the `/v1` prefix | Low |
| API-10 | `docs/API-SPEC.md` predates `/active-offers`, `/landing-page`, and the admin landing routes | Low |
| API-11 | Router mount order is load-bearing and undocumented (`/` and `/admin` catch-alls) | Low |
| API-12 | `GET /api/health` reports a hardcoded `db: 'up'` | Medium |
| API-13 | No request id / correlation id for tracing | Medium |
| API-14 | `notFound` reflects the request URL into the error message | Low |

---

## 3. Consistency assessment — good

- Envelope shape identical across all routes.
- Error codes are meaningful and machine-readable: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `STOCK_INSUFFICIENT`, `MOQ_NOT_MET`, `ORDER_STATE`, `PAYMENT_INVALID`, `COUPON_*`.
- HTTP methods are used correctly; `204` on deletes; `201` on creates.
- Mongo `11000` → `409 CONFLICT`, `CastError` → `400` handled centrally.
- `asyncHandler` wraps every route — no unhandled promise rejections.
- Ids are consistently serialised as `id` strings alongside `_id` where relevant.

## 4. Acceptance criteria

- [ ] Every write endpoint has a Zod schema.
- [ ] A global rate limiter exists, with tighter limits on auth, track-order, contact, coupon and webhook.
- [ ] `POST /orders` honours `Idempotency-Key`.
- [ ] No endpoint can return an unbounded collection.
- [ ] `/track-order` throttles and matches the phone exactly.
- [ ] `docs/API-SPEC.md` matches the implemented surface.
- [ ] `/api/health` reflects real database connectivity.
