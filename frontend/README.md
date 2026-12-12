# ACME Product Browser — frontend

React 19 + Vite SPA for the ACME Product Catalog. Routes:

- `/` — home and featured products
- `/products` — searchable, filterable, paginated catalog
- `/products/:slug` — product detail

The catalog state is kept in the URL, and API data is loaded with TanStack Query. Styling uses
Tailwind CSS 4 and shadcn/ui components, with the orange ACME theme defined in `src/index.css`.

```bash
npm ci
npm run dev      # http://localhost:5173, proxying /api to the Rust server on :3000
npm run build
npm run lint
```

The production server is the Rust binary at the repository root, which serves `dist/`. From the
repository root, run `npm --prefix frontend run build && scripts/start.sh`.
