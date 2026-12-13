# ACME Product Browser

A clear, minimalist product browsing and ordering experience for the ACME product catalog. The frontend is a React + Vite single-page app served by a Rust/Axum server that exposes the catalog and authentication over a small JSON API and captures orders through the ACME-ERP Orders API. Accounts are authenticated with `axum-login`, private server-side sessions, and Argon2 password hashes.

Signed-in customers can add products to a persistent bag, review it in a cart drawer, enter delivery details at checkout, and place an order. Orders are validated and priced by the ACME-ERP Orders API, including shipping, and listed in the customer's order history.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router
- **Server:** Rust, Axum, Tokio, tower-http
- **Catalog source:** `PRODUCTS_API_URL` when available, with a Postgres cache and a built-in sample catalog fallback
- **Orders:** ACME-ERP Orders API via `ORDERS_API_URL`, with catalog-priced totals and shipping

## Run locally

```bash
npm --prefix web ci
npm --prefix web run build
cargo build --release
./scripts/start.sh
```

The app is served at `http://localhost:3000`.

The Orders API is a separate ACME-ERP service. For local checkout, run ERP on a free port and point the website at it:

```bash
# in the erp-system repository
PORT=3100 ./scripts/start.sh

# in this repository
ORDERS_API_URL=http://localhost:3100 ./scripts/start.sh
```

The website uses the ERP demo service account (`manager` / `acme123`) when `ORDERS_API_USERNAME` and `ORDERS_API_PASSWORD` are not set.

## Configuration

| Variable | Purpose |
| --- | --- |
| `HOST` | Interface to bind (default `0.0.0.0`) |
| `PORT` | HTTP port (default `3000`) |
| `PRODUCTS_API_URL` | Base URL of the ACME Products API; `/products` is appended when needed |
| `ORDERS_API_URL` | Base URL of the ACME-ERP Orders API |
| `ORDERS_API_USERNAME` | ACME-ERP service account username (default `manager` for the demo) |
| `ORDERS_API_PASSWORD` | ACME-ERP service account password (default `acme123` for the demo) |
| `DATABASE_URL` | Optional Postgres URL for the catalog cache and user accounts |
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

Orders are priced and validated by the ACME-ERP Orders API when they are captured, so the website needs `ORDERS_API_URL` and a valid service account. Without `DATABASE_URL`, user accounts fall back to an in-memory store so the site can be previewed. With Postgres available, the `users` table is created automatically and accounts persist.

## Checks

```bash
cargo fmt --check
cargo test --all-targets
npm --prefix web run typecheck
npm --prefix web run lint
npm --prefix web run test
```
