# ACME Product Browser

A clear, minimalist product browsing and ordering experience for the ACME product catalog. The frontend is a React + Vite single-page app served by a Rust/Axum server that exposes the catalog and Orders API over a small JSON API. Accounts are authenticated with `axum-login`, private server-side sessions, and Argon2 password hashes.

Signed-in customers can add products to a persistent bag, review it in a cart drawer, enter delivery details at checkout, and place an order. Orders are validated against the catalog server-side, captured through the `Orders API`, and listed in the customer's order history.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router
- **Server:** Rust, Axum, Tokio, tower-http
- **Catalog source:** `PRODUCTS_API_URL` when available, with a Postgres cache and a built-in sample catalog fallback
- **Orders:** Rust/Axum `Orders API` with Postgres persistence and an in-memory fallback for preview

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
| `DATABASE_URL` | Optional Postgres URL for the catalog cache, user accounts, and orders |
| `SESSION_COOKIE_SECURE` | Set to `true` when the site is served over HTTPS |
| `WEB_DIST` | Built frontend directory (default `web/dist`) |

## API

- `GET /api/health` — service and catalog-source status
- `GET /api/products` — full catalog with categories and source metadata
- `GET /api/products?q=mug&category=Everyday%20Goods&sort=price-asc` — filtered and sorted catalog
- `GET /api/products/{id}` — a single product
- `GET /products/{id}` — client-side product detail route
- `GET /api/auth/session` — the signed-in user, or `{ "user": null }`
- `POST /api/auth/register` — create a `User` and start a session
- `POST /api/auth/login` — authenticate an email address and password
- `POST /api/auth/logout` — end the current session
- `POST /api/orders` — capture an authenticated customer's order
- `GET /api/orders` — list the signed-in customer's orders
- `GET /api/orders/{id}` — read one of the signed-in customer's orders
- `GET /checkout`, `GET /orders`, `GET /orders/{id}` — client-side checkout and order history routes

Orders are priced and validated against the current catalog when they are captured. Without `DATABASE_URL`, user accounts and orders fall back to an in-memory store so the site can be previewed. With Postgres available, the `users` and `orders` tables are created automatically and both persist.

## Checks

```bash
cargo fmt --check
cargo test --all-targets
npm --prefix web run typecheck
npm --prefix web run lint
npm --prefix web run test
```
