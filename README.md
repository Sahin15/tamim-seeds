# Tamim Seeds

Premium e-commerce platform for Tamim Seeds (Nur International).

For the frontend-only public catalog, follow the [tamimseeds.com launch plan](docs/launch.md).

## Project Structure

```text
tamimseeds/
  frontend/    # Customer storefront, campaign landing page (/lp), & admin dashboard (/admin)
  backend/     # Express API server, MongoDB models, seed scripts, & verification tests
  docs/        # Architecture, API, database, security, and audit documentation
```

## Apps & URLs

| Folder | URL | Command |
|---|---|---|
| `frontend` | http://localhost:5173 | `npm run dev:frontend` |
| `backend` | http://localhost:4000 | `npm run dev:backend` |

## Local setup

By default `backend/.env` uses `MONGODB_URI=memory` (in-memory MongoDB for quick local demos; data resets when the API stops). For persistent data, set `MONGODB_URI=mongodb://127.0.0.1:27017/tamimseeds` and run MongoDB (Docker example below).

1. Optional persistent MongoDB:

```bash
docker run -d --name tamim-mongo -p 27017:27017 mongo:7
```

2. Install:

```bash
npm install --prefix backend
npm install --prefix frontend
```

3. Run (two terminals):

```bash
npm run dev:backend
npm run dev:frontend
```

The API auto-seeds an empty database on startup.

Open http://localhost:5173/admin — Admin login: `admin@tamimseeds.in` / `Admin@12345`

`PAYMENT_MOCK=true` completes checkout without Razorpay keys.
