# ACME Product Browser

A clear, minimalist product browsing experience for the ACME product catalog. The frontend is a React + Vite single-page app served by a Rust/Axum server that exposes the catalog over a small JSON API and proxies the live Products API when one is configured.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router
- **Server:** Rust, Axum, Tokio, tower-http
- **Catalog source:** `PRODUCTS_API_URL` when available, with a Postgres cache and a built-in sample catalog fallback

## Run locally

```bash
npm --prefix web ci
npm --prefix web run build
cargo build --release
./scripts/start.sh
```

The app is served at `http://localhost:3000`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `HOST` | Interface to bind (default `0.0.0.0`) |
| `PORT` | HTTP port (default `3000`) |
| `PRODUCTS_API_URL` | Base URL of the ACME Products API; `/products` is appended when needed |
| `DATABASE_URL` | Optional Postgres URL for caching the last successful catalog |
| `WEB_DIST` | Built frontend directory (default `web/dist`) |

## API

- `GET /api/health` — service and catalog-source status
- `GET /api/products` — full catalog with categories and source metadata
- `GET /api/products?q=mug&category=Everyday%20Goods&sort=price-asc` — filtered and sorted catalog
- `GET /api/products/{id}` — a single product
- `GET /products/{id}` — client-side product detail route

## Checks

```bash
cargo fmt --check
cargo test --all-targets
npm --prefix web run typecheck
npm --prefix web run lint
npm --prefix web run test
```
