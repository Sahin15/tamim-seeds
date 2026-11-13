# Tamim Seeds — Frontend

React + Vite single-page application serving the customer storefront, campaign landing page, and lazy-loaded admin dashboard.

## Run

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 (visit `/admin` for the Admin Panel login and dashboard).

## What's included

- Storefront: Home, shop, category, search, product detail, cart, checkout, and customer account
- Admin dashboard (`/admin/*`): Lazy-loaded bundle for products, categories, inventory, orders, shipping, customers, coupons, banners, reviews, blog, crop guides, testimonials, landing page CMS, messages, and store settings
- Design tokens (`soil` / `leaf` / `canvas`), React Router, TanStack Query, Zustand, and Axios client with automatic refresh-token retry
