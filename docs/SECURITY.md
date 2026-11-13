# Tamim Seeds — Security

**Scope:** Storefront, admin, API, payments, PII, deployments  
**Stance:** Practical controls for a single-brand shop on a VPS + Atlas. Not a SOC2 programme.

---

## 1. Threat model (what we actually worry about)

| Threat | Why it matters | Primary control |
|---|---|---|
| Stolen admin session | Catalogue, orders, refunds | Short JWT, refresh rotation, admin rate limit, HTTPS |
| Payment tampering | Customer pays ₹1 for a cart | Server-side amounts; webhook signatures |
| Oversell / race | Two checkouts, one bag of seed | Stock check + idempotent capture transaction |
| XSS in reviews/descriptions | Token theft in SPA | CSP, sanitise HTML, httpOnly refresh |
| Credential stuffing | Customer + admin logins | Rate limits, bcrypt, later optional lockout |
| Webhook forgery | Fake “paid” orders | Razorpay HMAC, raw body |
| Mongo injection | Classic Node risk | Mongoose, no string-concat queries, Zod types |
| Secret leak in Git | Total compromise | `.env` gitignore, GitHub secrets, pre-commit ignore |
| Image/HTML upload | Stored XSS, disk fill | Cloudinary, type/size checks, no SVG as HTML |
| IDOR on orders | User A reads User B | `userId` from token, never from client for authz |

Out of scope for v1: DDoS beyond Nginx + rate limit, WAF vendor, HSM.

---

## 2. Transport and hosting

- TLS 1.2+ at Nginx; redirect HTTP → HTTPS.
- HSTS once HTTPS is stable.
- Express binds `0.0.0.0:$PORT` internally; **do not** expose Node to the public internet — only Nginx.
- SSH keys for deploy; disable password SSH on the VPS.
- Atlas IP allowlist = VPS egress IP (and CI if needed). Not `0.0.0.0/0` in production.

---

## 3. Application hardening (Express)

- `helmet` with a **Content-Security-Policy** that allows the app origin, Cloudinary, Razorpay checkout scripts/frames, and Google Fonts if used.
- CORS allowlist: storefront origin and admin origin only. No `*`.
- `express.json` size limit (e.g. 200kb). Multipart only on media route with file size cap (~5 MB) and MIME allowlist (`image/jpeg`, `image/png`, `image/webp`).
- Disable `X-Powered-By`.
- Trust proxy: `app.set('trust proxy', 1)` behind Nginx so rate limits and secure cookies see real protocol.

---

## 4. Authentication and sessions

- Passwords: bcrypt cost factor **12+**. Never log passwords or tokens.
- Access JWT: 15 minutes, signed with `JWT_SECRET` (≥ 32 random bytes). Payload: `sub`, `role`, `tokenVersion` optional.
- Refresh: random 256-bit, **hashed in DB**, httpOnly, `Secure`, `SameSite=Strict` (or `Lax` if OAuth later needs it; v1 Strict is fine on same site). Path `/api/v1/auth`.
- Logout deletes refresh row.
- Password reset: random token hashed, 30-minute expiry, single use.
- Blocked users (`status=blocked`) fail at auth middleware even with a valid JWT (`tokenVersion` bump or status check per request — **status check per request** is simpler).

**Admin:**

- Separate login route and rate limiter.
- No default `admin@localhost` in production seeds.
- First admin created via a one-off script using env vars, not a public register.

Customers cannot set `role` in register/patch. Ignore extra fields (Zod strip).

---

## 5. Authorisation

- Middleware `requireAuth`, `requireRole('admin')`.
- Resource checks: `order.userId === req.user.id` unless admin.
- Admin analytics and customer PII only on admin routes.
- Storefront config endpoint never returns GST secrets that are not already public (GSTIN on invoice is public; SMTP passwords are not).

---

## 6. Payments

- Razorpay **key secret** and **webhook secret** only on the server.
- Publishable **key id** may appear in the storefront.
- Verify:

  `HMAC_SHA256(orderId + "|" + paymentId, secret)`

  and webhook signature per Razorpay docs.
- Amount in Razorpay order **equals** `order.pricing.totalPaise`. If mismatch, fail closed.
- `finalizePaidOrder` is idempotent (unique `razorpayPaymentId`).
- Do not mark paid from a client flag (`paid: true` in JSON).
- Log payment ids, never full card data (Razorpay does not send PAN if used correctly).

---

## 7. Data protection

- PII: name, phone, email, addresses, order history.
- At rest: Atlas encryption at rest (provider default).
- In transit: TLS.
- Backups: Atlas automated backups enabled; test restore once before launch.
- Admin views of customers: audit later; v1 at least do not export CSV unauthenticated.
- Logs: redact `Authorization`, cookie headers, password fields.
- Retention: keep orders indefinitely for accounting; notifications can TTL.

**India:** privacy policy and terms must describe collection of phone, address, and payment metadata. This is a legal artefact (content), not extra encryption.

---

## 8. Injection, XSS, CSRF

- **Mongo:** queries via Mongoose documents; cast IDs with `mongoose.Types.ObjectId.isValid`; Zod ObjectId strings.
- **XSS:** reviews and descriptions. If Markdown, render with a sanitising library. If HTML from admin, sanitise on save (allowlist tags). React’s default escaping covers most UI; `dangerouslySetInnerHTML` only on sanitised fragments.
- **CSRF:** Bearer access tokens in headers are not auto-sent by foreign sites. Refresh cookie is `SameSite=Strict`. Razorpay webhook is not cookie-authenticated.
- **Open redirect:** `href` on banners allowlist relative paths or https URLs.

---

## 9. File uploads

- Server-side Cloudinary signed upload.
- Strip EXIF optional (privacy of farm photos).
- Random public IDs; do not use original filenames as paths.
- No user-uploaded SVG executed as XML.

---

## 10. Rate limiting and abuse

See `API-SPEC.md`. Additional:

- Honeypot or delay on register if bots appear.
- Captcha **not** in v1 (friction). Add if stuffing appears.
- Inventory: integer bounds; reject negative qty.

---

## 11. Dependencies and CI

- Pin major versions; `npm audit` in CI (fail on high for API).
- Dependabot or equivalent later.
- No `--no-verify` culture; do not commit `.env`.
- Production `NODE_ENV=production`.

---

## 12. Nginx / PM2

- Hide server tokens.
- Client max body size aligned with upload limit.
- Webhook path: no buffering issues; adequate `client_max_body_size` for JSON.
- PM2 runs as non-root user.
- Env file on server with `600` permissions.

---

## 13. Security test checklist (before launch)

- [ ] Register ignores `role: admin`
- [ ] User cannot GET `/orders/:someoneElsesId`
- [ ] Tampered Razorpay signature → 400, order not paid, stock unchanged
- [ ] Replay webhook does not double-decrement stock
- [ ] SQL/NoSQL payloads in search `q` do not 500
- [ ] Admin routes 401 without token, 403 as customer
- [ ] Cookies not readable from JS (`HttpOnly`)
- [ ] Mixed content absent
- [ ] Secrets grep in repo (JWT, mongodb+srv passwords)

---

## 14. Incident basics

If JWT_SECRET leaks: rotate secret (all sessions die), rotate refresh, check admin lastLoginAt.  
If Razorpay secret leaks: rotate in dashboard, invalidate old webhooks.  
If Atlas URI leaks: rotate password, check access logs.
