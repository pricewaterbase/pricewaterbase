---
title: PWB (PriceWaterBase)
sdk: docker
app_port: 3000
pinned: false
---

# PWB (PriceWaterBase)

A Docker-free, Supabase-compatible local backend powered by real Postgres (embedded native or PGlite/WASM) and `pg-mem`, wire-compatible with `@supabase/supabase-js`.

## Features

- **Drop-in Supabase Compatibility**: Auth (GoTrue), PostgREST, Storage (with S3-compatible endpoint), Realtime, Edge Functions, and Postgres wire protocol.
- **Multiple Database Engines**:
  - `native` — Embedded native Postgres (default on macOS/Linux)
  - `wasm` — PGlite/WASM (browser-ready, default on Windows)
  - `pgmem` — Ultralight in-memory Postgres subset for fast local dev/preview
  - External Postgres via `--database-url` / `DATABASE_URL`
- **Built-in Admin UI**: Modern studio interface available at `/_/` for managing tables, SQL queries, authentication, storage, automations, and logs.
- **Zero-Config Local Dev**: Deterministic demo keys (`anon`, `service_role`, S3 credentials) out of the box.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start in development mode (port 3000)
npm run dev

# Or start with in-memory pg-mem engine
npx tsx src/cli.ts start --port 3000 --host 0.0.0.0 --engine pgmem
```

Once running:
- **API URL**: `http://localhost:3000`
- **Admin UI**: `http://localhost:3000/_/`
- **S3 Endpoint**: `http://localhost:3000/storage/v1/s3`

## Build & Production

```bash
# Build backend
npm run build

# Build Admin UI
npm run build:admin

# Start production server
npm start
```

## Docker / GHCR

Pre-built container images are published to GitHub Container Registry (`ghcr.io`) via GitHub Actions.

```bash
docker run -p 3000:3000 ghcr.io/pricewaterbase/pwbdb:latest
```

## License

MIT
