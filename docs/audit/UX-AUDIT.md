# UX, Mobile & Accessibility Audit

---

## 1. Overall impression

The storefront **already reads as a premium agricultural brand**, not a template. The forest/leaf/gold palette is applied consistently through Tailwind `@theme` tokens, the layout rhythm is calm, product cards are clean, and the campaign landing page is genuinely strong — cinematic hero, parallax, staged reveals, gold accent discipline.

This is above the level of a typical MERN build. The gaps are in **states and polish**, not in visual direction.

---

## 2. Design system

| Element | Assessment |
|---|---|
| Colour tokens | **Good** — `forest`, `forest-dark`, `leaf`, `leaf-bright`, `gold`, `canvas`, `surface`, `ink`, `ink-muted`, `line`, `danger` defined once in `index.css` |
| Typography | **Medium** — a single family (Source Sans 3) for both display and body. Functional but not distinctive; a display serif for headings would lift the premium feel |
| Buttons | **Good** — one `Button` component, five variants, three sizes, focus-visible ring, `min-h-11` touch target |
| Price | **Good** — dedicated component with compare-at strikethrough and tabular numerals |
| Badge | Good |
| Spacing | **Medium** — mostly consistent `px-4 sm:px-6` / `py-8 sm:py-10`, with drift in a few sections |
| Cards | **Medium** — heavy reliance on `border border-line bg-white rounded-xl`; shadow and border together in places reads busier than premium |
| Motion | **Good on the landing page**, sparse elsewhere. Page transitions are absent |

`utils.js` provides `cn()` for class merging — used consistently. Good hygiene.

---

## 3. Missing states

This is the largest systematic UX gap.

| State | Status |
|---|---|
| Loading skeletons | **None anywhere.** Content pops in section by section |
| Empty states | Cart only. Shop with no results, empty wishlist, no orders, no addresses, no notifications all render blank |
| Error states | Three total, two of which `<Navigate>` away and **destroy the URL** — a bad category slug silently becomes `/shop` instead of a 404 |
| Inline form errors | Auth pages only (RHF + Zod). Checkout address and contact surface errors as toasts |
| Optimistic UI | None — every action waits for the round trip |
| Disabled/in-flight | Present on checkout "Pay now" and coupon "Apply" |
| Success confirmation | Toast only; no persistent confirmation surfaces |

Skeletons and empty states are the highest-leverage UX work available: cheap, systematic, and they change the perceived quality of the whole site.

---

## 4. Page-by-page

**Home** — Strong hero with carousel dots, trust strip, offers strip, scrollable category rail, 2-col mobile product grid, stats, testimonial carousel. Missing: skeletons, `alt` on the hero, section transitions, "new arrivals"/"seasonal picks" beyond one featured row.

**Shop / Category** — Desktop sidebar + mobile bottom sheet is the right pattern. Missing: pagination, result count, active-filter chips, clear-all, price/crop/pack filters, breadcrumbs, and a no-results state.

**Product** — Variant selector, quantity stepper, specs, add to cart. Missing: image gallery/zoom (single image only), sticky mobile add-to-cart bar, reviews section with rating distribution, related products, delivery estimate, stock urgency ("only 3 left"), back-in-stock capture, share buttons.

**Cart** — Recently improved and now good: coupon input, tappable offer chips, discount/shipping/GST breakdown, sticky summary on desktop. Missing: per-line stock warnings, "no longer available" notices, save-for-later, `couponError` display.

**Checkout** — Server-authoritative totals now displayed. Missing: **client-side validation**, an order-review step, progress indicator, and a stable total (it shifts once the server merge resolves).

**Account** — Orders, addresses, wishlist links. Missing: order status timeline, reorder, invoice download, profile edit UI, address edit/delete (API exists), notification centre.

**Content (Blog / Crop Guide / About / Contact / Farmer Support)** — Present and wired to the CMS. Crop guides are a real asset. Missing: related-product links from guides, reading time, author, share.

**Legal** — One-sentence placeholders for Privacy and Terms. **No Shipping, Return, Refund or Cancellation policy pages exist.** A second, richer `LegalPages.jsx` exists in the repo but is not routed — the app ships the weaker version.

**Campaign landing (`/lp`)** — The strongest page. Fully CMS-driven, sticky mobile CTA, parallax hero, staged reveals. Missing: a conversion-tracking hook and a lead-capture fallback for visitors not ready to buy.

---

## 5. Mobile

Deliberate mobile work has already been done and it shows:

- `overflow-x-hidden` on `body` and `#root`
- `min-h-dvh` rather than `vh`
- 2-column product grids on phones
- Hamburger drawer with a scrollable, accordion Categories section
- Bottom-sheet filters on shop
- Sticky CTA on the campaign page
- `min-h-11 min-w-11` touch targets on icon buttons
- `viewport-fit=cover` plus `env(safe-area-inset-*)` padding
- `scrollbar-hide` utility for horizontal rails

**Remaining mobile gaps:**

| Issue | Severity |
|---|---|
| No `inputMode`/`type` on phone and PIN inputs — wrong keyboard every time | High |
| No sticky add-to-cart on the PDP | Medium |
| No sticky checkout summary bar on mobile | Medium |
| No pull-to-refresh or infinite scroll on listings | Low |
| Drawer does not trap focus or restore it on close | Medium (a11y) |
| Campaign hero uses `min-h-dvh` with parallax — heavy on low-end Android | Low |

---

## 6. Accessibility

| Check | Result |
|---|---|
| Semantic landmarks | Good — `header`, `nav`, `main`, `footer`, `section`, `article` |
| Heading order | Mostly correct; some sections jump levels |
| `aria-label` on icon buttons | **Good** — cart, wishlist, account, menu, close all labelled |
| `aria-expanded` / `aria-haspopup` on dropdowns | **Good** |
| `role="menu"` / `role="menuitem"` | Present |
| Focus-visible ring | **Good** — defined in the `Button` component |
| **`<label>` elements** | **None in the entire app.** Every input is placeholder-only |
| Placeholder as label | Fails WCAG 3.3.2; the text disappears on typing |
| Raw state keys as placeholders | Checkout previously showed `fullName`, `pincode` — now mapped to readable labels, but still placeholders not labels |
| Focus trapping in drawer/sheet | **Absent** — Tab escapes behind the overlay |
| Focus restoration on close | Absent |
| `Escape` to close | Present on nav dropdowns; absent on the mobile drawer and filter sheet |
| `alt` text | Product images good; decorative images correctly `alt=""`; hero images missing meaningful alt where they carry content |
| Colour contrast | `ink-muted #5C6B63` on `canvas #F7FAF7` ≈ 4.9:1 — passes AA for body, marginal at small sizes. Gold `#F4C430` on white fails for text; used mostly on forest backgrounds, which passes |
| Form error announcement | No `aria-live`, no `aria-invalid`, no `aria-describedby` |
| Skip-to-content link | Absent |
| Keyboard-only purchase | Possible but awkward — drawer focus escape is the main blocker |

**Highest-value a11y fixes:** real `<label>` elements, focus trapping in the two overlays, and `aria-live` on form errors. All three are small and mechanical.

---

## 7. Premium-feel recommendations

Ordered by impact per unit of effort:

1. **Skeletons everywhere.** The single biggest perceived-quality lever.
2. **Real `<label>`s and inline validation.** Forms are where "professional" is judged.
3. **PDP image gallery with zoom.** Customers judge seed quality visually.
4. **Sticky mobile add-to-cart.** Conversion plus polish.
5. **A display typeface for headings.** One font change materially shifts brand perception.
6. **Order status timeline** on the customer order page — `statusHistory` is already captured.
7. **Page transitions** with the `framer-motion` already installed.
8. **Reduce card chrome** — drop either the border or the shadow, not both.
9. **Trust signals near the buy button** — germination guarantee, lab-tested, return policy.
10. **Real legal pages.** Missing policies read as untrustworthy to a cautious buyer.

## 8. Acceptance criteria

- [ ] Every async surface has a skeleton.
- [ ] Every list has an empty state with a recovery action.
- [ ] Every form input has a `<label>` and inline validation.
- [ ] Both overlays trap focus and restore it on close.
- [ ] Phone and PIN inputs open a numeric keypad on mobile.
- [ ] The PDP has a gallery and a sticky mobile add-to-cart.
- [ ] A bad URL renders a real 404, preserving the URL.
- [ ] Lighthouse accessibility ≥ 95 on home, PDP and checkout.
