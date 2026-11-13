# Tamim Seeds — Product Specification

**Brand:** Tamim Seeds  
**Operator:** Nur International  
**Document type:** Product requirements (planning only)  
**Audience:** Engineering, design, operations  
**Status:** Planning baseline  

---

## 1. Purpose

Tamim Seeds is a premium agricultural seed brand. The platform is a **direct-to-customer and dealer-capable storefront** that sells seed packs with trust, agronomic clarity, and a professional Indian brand presence.

The product is **not** a generic marketplace. It is a **branded commerce site**: one seller (Nur International), curated catalogue, educational product pages, and an operations console for staff.

This document defines **what** we will build and **why**. Technical how is in `ARCHITECTURE.md`. Data is in `DATABASE-DESIGN.md`.

---

## 2. Problem statement

Indian seed buyers (farmers, agri-retailers, and informed home growers) currently discover products through dealers, WhatsApp, and generic marketplaces. Those channels:

- Dilute brand control over imagery, variety claims, and pack authenticity.
- Make stock, pricing, and order status hard to track.
- Do not present Tamim Seeds as a premium, trustworthy house.

The website must feel like a **seed house with a modern store**: crop-first navigation, variety-level detail, pack sizes, and a checkout that works on mobile in Indian network conditions.

---

## 3. Users and jobs

### 3.1 Guest shopper

**Job:** Evaluate varieties and packs before committing an account.

- Browse home, categories, product listing, and product detail.
- Search, filter, and sort.
- Add to cart (guest cart).
- Create account at checkout or earlier.

**Why guests can shop:** Forcing login before browse kills conversion on mobile. Cart persistence after signup is a core requirement.

### 3.2 Registered customer

**Job:** Buy the right pack, get it delivered, and reorder.

- Account, profile, addresses, wishlist, order history, order tracking.
- Reviews after fulfilment (or after a defined window).
- Saved addresses for repeat seasonal buying.

### 3.3 Admin / operations (Nur International staff)

**Job:** Run catalogue, stock, orders, promotions, and store content without engineering help.

Roles in v1 are intentionally small: `customer` and `admin`. A `staff` role with finer permissions is a later increment if more than one operator needs restricted access.

### 3.4 Out of scope for v1 (explicit)

- Multi-vendor marketplace.
- Dealer B2B portal with credit ledgers (may be Phase 4+).
- Farmer advisory chat / AI agronomist.
- Native mobile apps (responsive web first).
- Multi-currency / export storefront.
- Subscription / standing orders.

These are deferred so the first release stays a **solid branded shop**, not a platform.

---

## 4. Customer capabilities

Mapped to user journeys. Each capability is in-scope for the product; sequencing is in `DEVELOPMENT-ROADMAP.md`.

| Capability | Customer value | Notes |
|---|---|---|
| Browse products | Discover catalogue | Listing uses variants for price/stock display |
| Browse categories | Crop / use navigation | Categories are hierarchical (one parent max in v1) |
| Search | Find variety or crop | Name, slug, SKU, crop type, variety |
| Filter and sort | Narrow packs | Crop, category, pack size, price, in-stock, featured |
| Product detail | Trust and agronomy | Specs, variety, crop, images, pack selector |
| Product images | Visual proof of quality | Gallery; primary image for cards |
| Cart add / manage | Build an order | Qty respects MOQ and stock |
| Checkout | Convert | Address + shipping + payment |
| Delivery address | Reliable fulfilment | Multiple addresses; one default |
| Place order | Contract of sale | Snapshot of items, prices, tax |
| Online payment | Collect money | Razorpay (see decisions) |
| Track order | Reduce support load | Status timeline, not live GPS in v1 |
| Account | Identity | Email/phone + password |
| Order history | Reorder and support | Filter by status |
| Profile | Keep data current | Name, phone, password |
| Wishlist | Seasonal intent | Variant-level |
| Reviews | Social proof | Moderated; one review per user per product |

---

## 5. Admin capabilities

| Capability | Why it exists |
|---|---|
| Manage products | Catalogue is the brand |
| Manage categories | Navigation and SEO |
| Manage inventory | Seeds are physical SKUs; oversell destroys trust |
| Manage orders | Fulfilment, cancel, refund initiate |
| Manage customers | Support and block abuse |
| Manage coupons | Seasonal campaigns |
| Manage banners | Home merchandising without deploys |
| Manage reviews | Quality and legal safety of claims |
| Manage product images | Visual merchandising |
| Dashboard analytics | Daily operating picture |
| Store settings | GST, contact, shipping floors, SEO defaults |

Admin is a **separate SPA** so the customer bundle stays lean and admin routes are not part of public SEO.

---

## 6. Domain: what a “product” is

### 6.1 Product vs variant

**Reasoning:** Seeds are sold in **pack sizes** (e.g. 10 g, 50 g, 100 g, 1 kg). Content (variety story, crop, images of the plant) is shared. Price, SKU, stock, and MOQ belong to the pack.

- **Product** = sellable variety page (Tomato Hybrid XYZ).
- **ProductVariant** = a pack (100 g pack, SKU TS-TOM-XYZ-100).
- **Inventory** = stock record for that variant (quantity, reserved, low-stock threshold).

The storefront **never sells a product without a selected variant**. If a product has one pack, the UI still uses a variant; it simply auto-selects it.

### 6.2 Product fields (content + commerce)

- Name, slug, brand (default “Tamim Seeds”).
- Short description, full description (rich text stored as sanitized HTML or Markdown — see `DECISIONS.md`).
- Images (ordered gallery).
- Specifications (key/value: germination %, purity, treating, sowing season).
- Seed variety, crop type.
- Category (required).
- Featured and active flags.
- SEO title, description, OG image override.
- Pack sizes live on variants, not as a free-text list on the product (the product may expose a derived `packSizes` in API responses).

### 6.3 Variant fields

- SKU (unique), pack size label, pack quantity + unit (`g`, `kg`, `seeds`, `packet`).
- Price (INR paise internally — see database doc).
- Optional compare-at / discount price.
- MOQ, max per order (optional).
- Active flag (hide a pack without unpublishing the variety).

### 6.4 Inventory fields

- `onHand`, `reserved` (cart/checkout holds are **not** reserved in v1; reservation happens at order placement).
- `lowStockThreshold`.
- Optional `trackInventory` (default true). If false, treat as always available (used only for non-physical extras later).

**Why no cart-level reservation in v1:** Distributed locks and TTL holds add complexity. Oversell risk is accepted and mitigated by stock check at order create + payment verify. Can add holds later if concurrent checkout becomes real.

---

## 7. Commerce rules

### 7.1 Pricing

- All customer-facing prices in **INR**.
- Display with Indian grouping (`₹1,250`).
- Discount price on variant must be `<` price when set.
- Order stores **line snapshots** so later catalogue edits do not rewrite history.

### 7.2 Tax (GST)

- Store-level GSTIN and default HSN for seeds.
- Per-order tax breakdown stored on the order.
- Exact GST rate for seed categories is a **business input** (often 5% or nil depending on notification). Configurable in StoreSettings, not hardcoded.

### 7.3 Coupons

- Types: `percentage`, `fixed`.
- Constraints: min order value, max discount, usage limit global + per user, date window, active flag.
- Optional product/category restriction (v1: whole cart or selected products).
- Coupon is re-validated at order placement, not only in cart UI.

### 7.4 Shipping

- v1: **flat or slab shipping** by order value and/or weight (sum of variant weights).
- Serviceable PIN codes: either “all India except list” or “allowlist”. Default assumption: pan-India with an exclusion list for remote PINs if needed.
- COD is **not** in the first payment milestone unless explicitly added later (see questions in `DECISIONS.md`).

### 7.5 Cart

- One cart per user (server).
- Guest cart in browser storage, merged on login (server wins on conflict by summing qty then capping to stock).
- Line identity: `variantId`.
- Qty change, remove, clear.
- Coupon applied on cart is a **draft**; order create is source of truth.

### 7.6 Checkout and orders

Happy path:

1. Cart valid (stock, MOQ, active product/variant).
2. Address selected (saved or new).
3. Totals computed server-side.
4. Order created in `pending_payment`.
5. Payment order created with Razorpay.
6. Client completes payment.
7. Webhook + client verify → `paid` → `confirmed`.
8. Admin packs → `packed` → `shipped` (AWB optional) → `delivered`.

Failure path: payment fails or abandoned → order stays `pending_payment` then expires to `cancelled` via a scheduled job (PM2 cron or node-cron).

**Inventory decrement** occurs when payment is verified, not when the pending order is created (avoids stock lock on abandoned Razorpay sessions). A short race can oversell; acceptable for v1 volume.

### 7.7 Reviews

- One review per customer per **product** (not per variant), after at least one delivered order containing that product.
- Rating 1–5, title optional, body, optional images later (v1 text only).
- Status: `pending` → `approved` | `rejected`.
- Storefront shows approved only. Product listing may show aggregate rating.

---

## 8. Content and merchandising

### 8.1 Home

Not a product grid dump. Sections:

- Brand hero (banner CMS).
- Trust strip (years, purity, germination testing — copy from StoreSettings / CMS-like fields).
- Featured crops / categories.
- Featured products.
- Seasonal banner.
- How to order / delivery promise.
- Footer: Nur International legal, contact, policies.

### 8.2 Category and listing

- Crop-forward filters.
- Cards: primary image, variety name, crop, pack price from, stock chip, rating.
- Empty states with alternate categories (no generic “no products”).

### 8.3 Product page

The brand’s **trust page**:

- Variety name + crop type.
- Pack size selector with price and stock.
- Agronomic specs table.
- Germination / sowing guidance in description.
- Gallery.
- Related products in same crop.
- Reviews.

Avoid marketplace clutter (sponsored ads, 20 CTAs, fake urgency).

---

## 9. SEO and marketing (product-level)

- Unique slug per product and category.
- Unique title and meta description.
- Canonical URLs.
- Public sitemap and robots.
- JSON-LD `Product` + `Organization` + `BreadcrumbList`.
- Hindi content is **not** required for v1; English storefront with Indian English copy. i18n architecture is optional later.

Technical approach to crawlability is in `ARCHITECTURE.md` (prerender, not a Next.js rewrite).

---

## 10. Notifications (product intent)

v1 channels: **email** (transactional) and **in-app** records.

Events:

- Order placed / paid / shipped / cancelled.
- Password reset (if implemented in auth phase).
- Review approved (optional).

SMS/WhatsApp are high-value in India but need DLT / WhatsApp Business setup. Schema supports `channel`; providers are plugged later.

---

## 11. Analytics (admin dashboard)

v1 metrics (computed from Mongo, not a warehouse):

- Revenue (paid orders) today / 7d / 30d.
- Order counts by status.
- Low-stock variants.
- Top products by units.
- New customers (period).

No third-party product analytics required for launch. Optional later: GA4.

---

## 12. Quality bar (product)

- Mobile-first: primary design viewport 360–430 px, then desktop.
- Perceived performance: listing usable on 4G; images lazy-loaded.
- Accessibility: keyboard for cart/checkout, labelled forms, contrast on earth-tone palette.
- Copy: professional Indian English; crop names familiar to farmers; no slang, no fake scarcity.

---

## 13. Success criteria (first production release)

The site is successful if:

1. A guest can find a variety by crop, pick a pack, pay online, and see the order in history.
2. Admin can add a variety with two pack sizes, images, stock, and see it on the storefront without a deploy.
3. Payment verification never marks an order paid without a matching Razorpay signature/webhook.
4. Catalogue pages are indexable (status 200 HTML with product name in document).
5. The visual system does not look like a Bootstrap/Amazon clone (see `DESIGN-SYSTEM.md`).

---

## 14. Assumptions (product)

See also `DECISIONS.md`.

- Single warehouse / single origin shipping.
- Catalogue size: hundreds of SKUs, not millions.
- Traffic: brand site scale, not Flipkart scale.
- Staff: small team; one admin app is enough.
- Language: English v1.
- Legal pages (privacy, terms, shipping, refund) exist as static routes with CMS-or-markdown content in StoreSettings or simple pages.
