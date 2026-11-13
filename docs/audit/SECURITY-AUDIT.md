# Security Audit

No secret values are reproduced in this document.

---

## 1. Summary

| Domain | Rating |
|---|---|
| Password handling | Good |
| Session / refresh tokens | Good |
| Customer authorization (IDOR) | Good |
| Input validation (Zod routes) | Good |
| Admin authorization | Medium |
| Admin input validation | **High risk** |
| Payment webhook | **Critical** |
| Rate limiting | High risk |
| Token storage (client) | High risk |
| Secrets management | Medium |
| File upload | N/A (not implemented) |
| Error disclosure | Good |

---

## 2. Critical

### S-1 — Unauthenticated, forgeable payment webhook
`POST /api/v1/payments/webhook` performs no signature verification, no auth, and no rate limiting, yet it marks orders paid and decrements stock. `RAZORPAY_WEBHOOK_SECRET` is defined in env and never read. Because the non-mock `razorpayOrderId` is derived as `` `rzp_pending_${order._id}` ``, a customer can forge a capture event for their own order and receive goods without paying.

Full detail and fix: [`PAYMENT-AUDIT.md`](./PAYMENT-AUDIT.md) § P-1.

---

## 3. High

### S-2 — Admin mass assignment via the generic CRUD factory
`crud(Model)` in `content/content.routes.js` and `PATCH /admin/settings` pass `req.body` directly into Mongoose with **no Zod schema**:

```js
const doc = await Model.create(body)                                  // POST
const doc = await Model.findByIdAndUpdate(req.params.id, req.body)    // PATCH
const settings = await StoreSettings.findOneAndUpdate({key:'default'}, req.body, {upsert:true})
```

Affects: BlogPost, CropGuide, Testimonial, Banner, **Coupon**, ContactMessage, StoreSettings.

Consequences: `usedCount` can be rewritten, negative coupon values accepted, arbitrary schema fields set, and store settings (shipping thresholds, GST rate) changed without type checking. Requires an admin token, so it is an integrity and blast-radius problem rather than a privilege-escalation one — but every other write route in the codebase is validated, and these are the exception.

### S-3 — Access token stored in `localStorage`
`frontend/src/stores/auth.js` and `admin/src/lib/api.js` persist the JWT via Zustand `persist`. Any XSS — including a compromised npm dependency — can exfiltrate it. The refresh token is correctly `httpOnly`, so the damage window is the 15-minute access token lifetime, which is reasonable mitigation, but the admin token grants full store control.

Options: keep the access token in memory only and rely on the refresh cookie on page load, or shorten the admin token lifetime further.

### S-4 — Rate limiting covers three routes only
```js
app.use('/api/v1/auth/login',       rateLimit({ windowMs: 60_000, max: 20 }))
app.use('/api/v1/auth/admin/login', rateLimit({ windowMs: 60_000, max: 10 }))
app.use('/api/v1/auth/register',    rateLimit({ windowMs: 60_000, max: 10 }))
```

Unprotected and abusable:

| Route | Abuse |
|---|---|
| `POST /track-order` | Order-number + phone enumeration; leaks name, address, items, total |
| `POST /contact` | Spam flood into the admin inbox |
| `POST /cart/coupon` | Coupon brute-force with distinguishable error codes |
| `POST /payments/webhook` | Unlimited forged capture attempts |
| `POST /auth/refresh` | Token-guessing attempts |
| `GET /products`, `/search` | Scraping |

There is no global fallback limiter.

### S-5 — Order tracking discloses PII on a weak check
```js
const phoneOk = req.body.phone && order.shippingAddress?.phone?.includes(req.body.phone.slice(-10))
```
`includes()` is a substring test rather than equality. Combined with no rate limit, guessing an order number plus a phone number returns the full order: customer name, complete address, items and amount.

---

## 4. Medium

| ID | Finding |
|---|---|
| S-6 | **No account lockout / progressive delay.** 20 login attempts per minute per IP indefinitely; distributed attempts are unconstrained. |
| S-7 | **No password strength rules** beyond `min(8)` — no breach-list check, no complexity requirement. |
| S-8 | **No password reset flow exists**, so there is also no reset-token hygiene to get wrong — but users are permanently locked out. |
| S-9 | **No CSRF defence on the refresh endpoint.** The cookie is `sameSite: 'strict'` in production (good) but `'lax'` in development, and there is no CSRF token. `strict` is adequate for modern browsers; document the reliance. |
| S-10 | **`backend/.env` exists in the working tree** with a real admin password. Confirm `.gitignore` covers it before any push; rotate the credential before production. |
| S-11 | **Default admin credentials are seeded from env on every boot** (`admin@tamimseeds.in` / a known dev password) and are also **pre-filled in the admin login form** in `admin/src/App.jsx`. Remove the pre-fill before deployment. |
| S-12 | **Single admin role.** No separation between owner, catalogue manager and fulfilment staff. Everyone can refund and reprice. |
| S-13 | **`notFound` reflects the request URL** into the JSON error message. JSON content type makes XSS unlikely, but it is unnecessary reflection. |
| S-14 | **No security headers beyond helmet defaults** — no CSP. `crossOriginResourcePolicy: 'cross-origin'` is set to allow `/demo` images, which is correct but widens the default. |
| S-15 | **No audit log** of admin actions (price changes, refunds, status overrides, customer blocks). |
| S-16 | **`requireAuth` loads the full User document on every request**, including on hot paths. Not a vulnerability; a DoS amplification factor. |

---

## 5. Explicitly checked and clean

| Check | Result |
|---|---|
| Password hashing | bcrypt via `User.hashPassword` / `comparePassword`; `passwordHash` is `select: false` |
| Refresh token at rest | SHA-256 hashed, never stored raw |
| Refresh token rotation | Old token deleted and reissued on every `/refresh` |
| Refresh token expiry | TTL index on `expiresAt` |
| Cookie flags | `httpOnly`, `secure` in prod, `sameSite: strict` in prod, scoped `path=/api/v1/auth` |
| Customer/admin login separation | `/auth/login` rejects admins; `/auth/admin/login` rejects customers |
| Blocked users | `status !== 'active'` rejected at login **and** on every `requireAuth` |
| IDOR — orders | `Order.findOne({ _id, userId: req.user._id })` |
| IDOR — addresses | `Address.findOne({ _id, userId })` on patch/delete/default |
| IDOR — cart / wishlist / notifications | All scoped by `userId` |
| Review status injection | Zod strips unknown keys; `status` is force-set to `'pending'` |
| Review eligibility | Requires a **delivered** order containing the product |
| NoSQL injection | All identifiers pass through Mongoose casting; no `$where`; no raw operator spread from user input |
| XSS via `dangerouslySetInnerHTML` | Not used anywhere in the frontend |
| Price manipulation | Impossible — server recomputes from the database |
| 5xx message disclosure | Masked to "Internal server error" in production |
| CORS | Restricted to `CLIENT_URL` and `ADMIN_URL` with credentials |
| Payload size | `express.json({ limit: '200kb' })` |
| Cart size | Capped at 50 lines |
| `trust proxy` | Set — correct for rate limiting behind a proxy |

---

## 6. File upload

Not implemented. `multer` and `cloudinary` are installed but never imported; images are URL strings typed into admin forms.

**When upload is added, it must include:** MIME sniffing (not just extension), size cap, dimension cap, filename regeneration, no execution from the storage path, an allowlist of image types, and orphan cleanup. Uploading to Cloudinary with a signed preset avoids most of this surface — recommended.

---

## 7. Remediation order

1. **S-1** webhook signature + raw body + replay protection.
2. **S-4** global rate limiter, plus specific limits on track-order, contact, coupon and webhook.
3. **S-2** Zod schemas for every admin write, including `/admin/settings`.
4. **S-5** exact phone match and throttling on track-order.
5. **S-11** remove pre-filled admin credentials; force a password change on first login.
6. **S-3** move the access token out of `localStorage`.
7. **S-15** admin audit log.
8. **S-12** granular admin roles.
