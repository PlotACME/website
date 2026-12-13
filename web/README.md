# ACME Product Browser — Web UI

React + TypeScript + Vite frontend for the ACME Product Browser. It is served by the Rust/Axum server in the repository root, which provides the catalog and authentication endpoints.

## Authentication

`/login` and `/register` use the server's `/api/auth` endpoints. Sessions are kept in an HttpOnly cookie, and the header reflects the signed-in user with a sign-out action.

## Development

Run the API server from the repository root, then start Vite:

```bash
npm run dev
```

Vite proxies `/api` to `http://127.0.0.1:3000`. The production build is written to `web/dist` and served by the Rust server.

## Checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
