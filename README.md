# ACME Product Browser

The product-browsing slice of the ACME corporate website. It implements the **Product Browser**
application function from the Corporate Website plateau: a public catalog that lists products,
supports search and filtering, and opens a detail page for each item.

## What the model becomes

| Model element | Implementation |
| --- | --- |
| **Product Browser** (Application Function) | React application in `frontend/` with home, catalog, and product-detail views |
| **Product Catalog** (Application Service) | Rust/Axum service in `src/` backed by PostgreSQL (with an in-memory fallback) |
| **Products API** (Application Interface) | REST endpoints under `/api` |
| **Product** (Data Object / Business Object) | `Product` in `src/catalog.rs` and `frontend/src/lib/api.ts` |
| **Browse products** (Business Process) | Search, category/price filters, sorting, pagination, and product lookup |
| **Everyday Goods / Vehicles & Gadgets / Explosives & Weapons** (Specializations) | The three catalog categories and their seeded products |
| **Website** (Application Component) | The Rust server, which also serves the built React SPA |
| **PostgreSQL** (System Software) | `[services.db]` dependency, `DATABASE_URL`, and `migrations/0001_init.sql` |
| **shadcn/ui** (System Software) | Components under `frontend/src/components/ui` |

Authentication, checkout, and order management are separate work packages and are intentionally
not implemented here.

## Stack

- **Backend:** Rust 1.90, Axum 0.8, SQLx 0.8 (PostgreSQL), Tower HTTP
- **Frontend:** React 19, Vite 8, TypeScript, React Router 7, TanStack Query 5
- **UI:** Tailwind CSS 4, shadcn/ui, Lucide icons, Geist
- **Database:** PostgreSQL 17; the server falls back to a seeded in-memory catalog when no
  `DATABASE_URL` is configured or the database is unreachable

## Run

```bash
# Install dependencies
cargo fetch
npm --prefix frontend ci

# Build the SPA and release server
npm --prefix frontend run build
cargo build --release

# Start on http://0.0.0.0:3000
scripts/start.sh
```

`scripts/start.sh` builds any missing frontend assets or release binary before starting. The Plot
`[tasks] start` task runs the same script. Set `HOST`, `PORT`, and `STATIC_DIR` to override the
defaults (`0.0.0.0`, `3000`, `frontend/dist`).

### Database

When `DATABASE_URL` is set, the service applies `migrations/0001_init.sql` and seeds the 18 demo
products if the table is empty. Without a database it uses the same seed data in memory, so the
browsing experience is fully available either way.

## HTTP API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health |
| `GET` | `/api/products` | List/search products |
| `GET` | `/api/products/{slug}` | Product detail |
| `GET` | `/api/categories` | Categories and product counts |

`GET /api/products` accepts `q`, `category`, `minPrice` (cents), `maxPrice` (cents), `sort`
(`featured`, `rating-desc`, `price-asc`, `price-desc`, `name-asc`), `page`, and `pageSize`
(default 12, maximum 48). Responses use camelCase JSON with `products`, `total`, `page`,
`pageSize`, and `totalPages`.

## Frontend routes

- `/` — hero, collection cards, featured products
- `/products` — searchable catalog with URL-synced filters, sorting, pagination, and a mobile
  filter sheet
- `/products/:slug` — product detail, features, stock, rating, and related products
- `*` — not-found page

## Verify

```bash
cargo test          # unit + API integration tests
cargo check --all-targets
npm --prefix frontend run build
cargo clippy --all-targets -- -D warnings
npm --prefix frontend run lint
```
