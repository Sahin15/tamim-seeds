# Edge Case Matrix

**Risk key:** 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low / handled

---

## Inventory & product

| # | Case | Current behaviour | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 1 | Out of stock | `availableQty: 0`; `inStock: false`; card shows out of stock; add-to-cart blocked at API | ✅ as-is | 🟢 | — |
| 2 | Low stock | Computed for admin only | Customer sees "only N left" | 🟡 | Surface `availableQty` on PDP/cart |
| 3 | Product deactivated while in cart | `enrichCart` silently drops the line | Explicit "no longer available" notice | 🟠 | Return removed lines in the cart response |
| 4 | Price changed while in cart | Server recalculates; customer sees a different total with no explanation | Show "price updated" and require acknowledgement | 🟠 | Compare client snapshot vs server, flag deltas |
| 5 | Variant deactivated | Dropped from the cart silently | Same as #3 | 🟠 | Same |
| 6 | Product deleted | No delete endpoint exists | Archive, never hard delete | 🟡 | Add `archivedAt` |
| 7 | Category deleted with products | Hard delete via `crud()`; products orphaned, listing breaks | Block or reassign | 🟠 | Pre-delete dependency check |
| 8 | Stock edited during checkout | Blind `findOneAndUpdate` — lost update | Atomic `$inc` | 🟡 | Conditional update |

## Cart

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 9 | Guest cart → login | Merged, quantities clamped to available | ✅ | 🟢 | — |
| 10 | Guest cart → register | Merged (recently added) | ✅ | 🟢 | — |
| 11 | Logged-in add to cart | Written to **local store only** until merge | Write to server immediately | 🟠 | Use `POST /cart/items` when authenticated |
| 12 | Cart in two tabs | Zustand `persist` does not sync; last write wins | Sync via storage events or server | 🟡 | Server cart as source of truth |
| 13 | Quantity above stock | Rejected with `STOCK_INSUFFICIENT` | ✅ | 🟢 | — |
| 14 | Quantity below MOQ | Rejected with `MOQ_NOT_MET` | ✅ | 🟢 | — |
| 15 | Cart over 50 lines | Rejected | ✅ | 🟢 | — |
| 16 | Stale cart after days idle | Prices are a stale snapshot until checkout | Refresh on mount | 🟠 | Fetch server cart on cart page load |

## Coupons

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 17 | Invalid code | `COUPON_INVALID`, toast | ✅ | 🟢 | — |
| 18 | Expired code | `COUPON_EXPIRED` | ✅ | 🟢 | — |
| 19 | Not yet started | `COUPON_NOT_STARTED` | ✅ | 🟢 | — |
| 20 | Usage limit reached | `COUPON_EXHAUSTED` | ✅ | 🟢 | — |
| 21 | Per-user limit reached | `COUPON_USER_LIMIT` | ✅ | 🟢 | — |
| 22 | Below minimum | `COUPON_MIN_SUBTOTAL` with the rupee amount | ✅ | 🟢 | — |
| 23 | Coupon becomes invalid mid-session | Auto-detached; `couponError` returned but **never rendered** | Visible explanation | 🟡 | Surface `couponError` |
| 24 | Coupon brute force | Unlimited attempts, distinguishable errors | Throttle | 🟡 | Rate limit |
| 25 | Refunded order's coupon | `usedCount` never decremented | Release on refund | 🟡 | Decrement in the refund path |
| 26 | Two coupons at once | Impossible (single field) | ✅ by design | 🟢 | — |

## Payment

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 27 | Payment fails | Order stays `pending_payment`; cron cancels at 1h | Retry UI + notification | 🟠 | Add retry |
| 28 | Paid, browser closes | **Order never captured**; cron cancels it — customer charged, order gone | Webhook or reconciliation captures | 🔴 | Verified webhook + poller |
| 29 | Paid, frontend request fails | Same as #28 | Same | 🔴 | Same |
| 30 | Webhook arrives late (<1h) | Captures correctly | ✅ | 🟡 | Depends on #31 |
| 31 | **Forged webhook** | **Marks any order paid** | Signature required | 🔴 | HMAC over raw body |
| 32 | Duplicate verify call | Idempotent by order status | ✅ | 🟢 | — |
| 33 | Duplicate webhook | Idempotent by status, but no `event.id` dedupe | Persist event ids | 🟡 | Event log |
| 34 | Paid but stock gone | Capture throws, transaction aborts — **charged, unfulfilled, silent** | Reserve upfront; auto-refund if it still happens | 🔴 | Reservation |
| 35 | Capture on standalone Mongo | **Always throws** (verified) | Must work | 🔴 | Replica set or non-transactional path |
| 36 | Double "Pay now" | Button disabled; capture idempotent | ✅ | 🟢 | — |
| 37 | Two tabs, same order | Single `Payment` (unique on orderId); idempotent | ✅ | 🟢 | — |
| 38 | Refund exceeds total | No cumulative check — possible | Cap at total | 🟠 | Track refunded sum |
| 39 | Refund with no provider call | Local state only | Real API call | 🔴 (live) | Razorpay refunds API |
| 40 | Refund without restock | Units permanently lost | Restock | 🟠 | Add to refund path |

## Orders

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 41 | Concurrent checkout, last unit | **Both orders created**; loser fails after payment | Exactly one succeeds | 🔴 | Reservation |
| 42 | Duplicate order submit | Two orders created | One | 🟡 | Idempotency key |
| 43 | `delivered → confirmed` | **Allowed** | Rejected | 🟠 | Transition table |
| 44 | `pending_payment → delivered` | **Allowed** — fulfils unpaid order | Rejected | 🔴 | Transition table |
| 45 | Cancel a paid order via admin | Allowed; no refund, no restock | Refund + restock or block | 🟠 | Side effects |
| 46 | Cancel after shipping | Allowed | Blocked | 🟠 | Transition table |
| 47 | Cron cancels an order at 1h | No notification; a later capture hits a cancelled order | Notify; handle late capture | 🟠 | Notification + reconciliation |
| 48 | Address deleted after ordering | Order keeps its snapshot | ✅ | 🟢 | — |
| 49 | Customer blocked mid-order | `requireAuth` rejects on the next request; the order stays | Define policy | 🟡 | Document |

## Auth & session

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 50 | Access token expires | Interceptor refreshes and retries once | ✅ | 🟢 | — |
| 51 | Refresh token expires | Session cleared silently mid-flow | Prompt to re-login, preserve context | 🟡 | Re-auth modal |
| 52 | Forgot password | **No flow exists** | Email reset link | 🟠 | Build it |
| 53 | Login brute force | 20/min per IP, no lockout | Progressive delay + lockout | 🟡 | Account lockout |
| 54 | Blocked user with a valid token | Rejected on every `requireAuth` | ✅ | 🟢 | — |
| 55 | XSS steals the token | `localStorage` — token exfiltrated | Memory-only access token | 🟠 | Move out of storage |

## Shipping & address

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 56 | Unserviceable pincode | Accepted | Blocked with a message | 🟠 | Serviceability table |
| 57 | Invalid pincode format | Server-side regex only; toast error | Inline client validation | 🟡 | Client Zod |
| 58 | COD requested | Not supported | Offer where eligible | 🟠 | COD support |
| 59 | Delivery fails / NDR | No workflow | NDR handling | 🟠 | Shipment model |
| 60 | RTO | No workflow, no restock | Restock + refund decision | 🟠 | Shipment model |
| 61 | Return request | Not implemented | Return flow | 🟡 | Post-delivery flow |

## Infrastructure & data

| # | Case | Current | Expected | Risk | Fix |
|---|---|---|---|---|---|
| 62 | Database unavailable | 500s; `/api/health` still reports `db: 'up'` | Real probe, graceful page | 🟠 | Fix health check |
| 63 | Server restart (dev) | **All data lost** (in-memory Mongo) | Persistent local DB | 🟡 | Local mongod |
| 64 | Network drop mid-request | Axios error → generic toast | Retry affordance | 🟡 | Retry UI |
| 65 | Image URL 404s | `ProductCard` falls back to a **hardcoded `127.0.0.1` URL** that also fails | Bundled placeholder asset | 🟠 | Local placeholder |
| 66 | Unknown route | React 404 page with **HTTP 200** | Real 404 | 🟡 | Server-side status |
| 67 | Contact-form spam flood | Unlimited writes | Throttle + honeypot | 🟡 | Rate limit |
| 68 | Order enumeration on `/track-order` | Unlimited attempts; full PII returned | Throttle + exact match | 🟠 | Rate limit |

---

## Summary

- 🔴 **Critical: 8** — all in payment and inventory (#28, #29, #31, #34, #35, #39, #41, #44)
- 🟠 **High: 24**
- 🟡 **Medium: 26**
- 🟢 **Handled: 18**

The eight critical cases are the Phase 0 backlog. They cluster tightly: fixing stock reservation, webhook verification, and the transaction/capture path closes six of them.
