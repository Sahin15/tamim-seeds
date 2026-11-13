# Premium Features Review

Classified by value to **Tamim Seeds specifically** — a premium Indian agricultural seed brand selling to farmers and serious growers. Not a generic e-commerce checklist.

---

## Must Have — the store is incomplete without these

| Feature | Status | Why |
|---|---|---|
| **Guest checkout** | ❌ | Forced registration is the largest single drop in Indian D2C funnels. Farmers buying one pack will not create an account. |
| **Password reset** | ❌ | Without it, a forgotten password is a permanently lost customer. |
| **Order confirmation email/SMS** | ❌ | Customers currently have no record of their purchase off-screen. In India, SMS/WhatsApp matters more than email. |
| **Pincode serviceability + delivery estimate** | ❌ | Rural delivery is genuinely uncertain. "Can you deliver to my village, and when?" is the first question, and sowing windows make the date decisive. |
| **COD** | ❌ | Still the dominant payment method for rural and semi-urban India. Excluding it excludes much of the target market. |
| **Real order tracking** | Partial | Status + total only. No AWB, no timeline, no courier link → support calls. |
| **Product image gallery** | ❌ | Seed buyers judge on pack imagery, seed appearance and label detail. One image is not enough. |
| **Working legal pages** | ❌ | Shipping, Return, Refund, Cancellation policies do not exist. Cautious buyers check these before a first purchase. |
| **Invoice / receipt** | ❌ | GST-registered buyers and resellers need one. `gstin` is already in `StoreSettings`. |

---

## Should Have — meaningful conversion or retention impact

| Feature | Status | Why |
|---|---|---|
| **Reviews surfaced on the PDP** | Backend ✅, UI unclear | The trust engine is already built — verified-purchase gated, moderated, rating computed. Surfacing it is cheap and high-value. |
| **Back-in-stock alerts** | ❌ | Seed demand is seasonal and spiky. Capturing intent during a stockout converts later instead of sending the customer to a competitor. |
| **Crop-based browsing** | Partial | `cropType` is indexed but there is no "shop by crop" entry point. This is how farmers actually think — by crop, not by category. |
| **Crop guide ↔ product linking** | ❌ | Guides exist and products exist; nothing connects them. This is the highest-leverage organic acquisition play available: rank for "tomato sowing guide", convert to seed sales. |
| **Recently viewed** | ❌ | Cheap (localStorage), measurable lift on multi-visit purchases. |
| **Related / frequently bought together** | ❌ | Seeds pair naturally (tomato + chilli + marigold border). Raises AOV. |
| **Sticky mobile add-to-cart** | ❌ | Mobile-first audience; small change, direct conversion impact. |
| **WhatsApp support link** | ❌ | The default support channel for Indian farmers. A floating button and a `wa.me` link cost almost nothing. `social.whatsapp` already exists in settings. |
| **Reorder from order history** | ❌ | Seeds are repeat-purchase by season. One-click reorder is natural here. |
| **Server-backed wishlist** | API ✅, UI localStorage-only | Wishlist is lost on device change; the backend is already built. |
| **Address edit/delete in UI** | API ✅, no UI | Basic account hygiene. |
| **Loading skeletons** | ❌ | The largest perceived-quality gap on the site. |
| **Admin image upload** | ❌ | Blocks routine catalogue work more than any other admin gap. |

---

## Nice to Have — real value, lower urgency

| Feature | Why |
|---|---|
| **Seed comparison** | Comparing two hybrids on germination %, maturity days and yield is genuinely useful for a serious grower. Requires structured specs, which `specifications[]` already supports. |
| **Smart product finder** | "What should I sow in Punjab in June?" — a guided quiz mapping state + season + crop to products. Strong brand differentiator; needs agronomy input. |
| **Seasonal recommendations** | Homepage module driven by sowing calendar. Depends on a season → crop mapping. |
| **Bulk / dealer pricing** | `minOrderQty` and `maxOrderQty` exist. If dealers are a channel, tiered pricing follows naturally. |
| **Recently purchased by others** | Social proof; needs traffic to feel credible. |
| **Multi-language (Hindi + regional)** | Substantial reach expansion; substantial content cost. Do it once the catalogue and flows are stable. |
| **Notification centre in the UI** | The `Notification` model and API exist; nothing renders them. |
| **Product Q&A** | Farmers ask practical questions; answers become SEO content. Needs moderation capacity. |

---

## Future — revisit after scale

| Feature | Why later |
|---|---|
| **Loyalty / points** | Needs repeat-purchase volume to be meaningful. |
| **Referral programme** | Word of mouth is strong in farming communities, but needs attribution infrastructure first. |
| **Personalised recommendations** | Requires behavioural data volume you do not have yet. |
| **Subscription / seasonal auto-ship** | Interesting for a seed business, but only after logistics are reliable. |
| **Mobile app** | The PWA-quality mobile web already built covers this need for now. |
| **Marketplace / third-party sellers** | Contradicts the single-brand premium positioning. |
| **Live chat** | WhatsApp covers it at a fraction of the operational cost. |
| **AR / 3D product view** | No value for seed packets. |

---

## Explicitly not recommended

| Feature | Why not |
|---|---|
| Social login | Adds OAuth surface and support burden; email + phone is enough. Revisit only if registration drop-off is measured and high. |
| Coupon stacking | Margin risk and a large increase in edge cases. The single-coupon model is correct. |
| Infinite scroll on shop | Hurts SEO and makes the footer unreachable. Use pagination with a "load more" affordance. |
| Aggressive exit-intent popups | Contradicts the premium positioning. |
| Gamification / spin-to-win | Wrong register for an agricultural brand selling to professionals. |

---

## Sequencing rationale

1. **Remove purchase blockers first** — guest checkout, COD, serviceability, password reset. Every one of these is a customer who currently cannot buy.
2. **Then close the trust loop** — confirmation messages, tracking, invoices, legal pages, visible reviews.
3. **Then raise conversion** — gallery, sticky CTA, related products, back-in-stock, WhatsApp.
4. **Then compound acquisition** — crop-guide-to-product linking plus the SEO work in [`SEO-AUDIT.md`](./SEO-AUDIT.md). This is where a seed brand's durable advantage lives: nobody outranks genuinely useful agronomic content.
5. **Then retention** — reorder, seasonal reminders, loyalty.

The crop guide asset is the most under-exploited thing in the product. It already exists, it is CMS-managed, and it is exactly what the target customer searches for.
