#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f frontend/dist/index.html ]]; then
  if [[ ! -d frontend/node_modules ]]; then
    npm --prefix frontend ci
  fi
  npm --prefix frontend run build
fi

if [[ ! -x target/release/acme-website ]]; then
  cargo build --release
fi

exec target/release/acme-website
