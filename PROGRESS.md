# Phase 1 Progress — Microservice E-Commerce Platform

Started: 24 December 2026. Plan: `../plan.html` (34 sections, Bangla).
All code, comments and UI text are English only. No secrets in code — only
`.env.example` placeholders. Nothing pushed to GitHub; this lives in the
sandbox until Rasel takes the code.

## Folder structure

```
code/
  master/               Orchestration only: docker-compose, contracts, libs, scripts
    contracts/          .proto files (auth, user, store, product, notification, common)
      events/           JSON Schemas (user.registered, product.created/updated,
                        store.created, notification.requested)
    libs/               Private versioned TypeScript libraries (@platform/*, v0.1.0)
      contracts/        Event types, permission constants, role bundles
      common/           Logger, AppError, env config, pagination, health
      auth-client/      JWT verify, permission check, store-scope checker
      events/           RabbitMQ pub/sub, outbox helper, idempotency
      db/               Postgres pool (parameterized only), Redis, migrations
    scripts/            init-databases.sql, dev.sh, generate-protos.sh
  auth-service/         Go — register/login/JWT/refresh rotation/gradual lockout
  notification-service/ Go — critical + normal queues, retry, DLQ, email templates
  user-service/         Node.js/TypeScript — profile, address book, wishlist
  store-service/        Node.js/TypeScript — stores, members, store roles, scope check
  product-service/      Node.js/TypeScript — products, variants, server-side price,
                        Postgres full-text search (Elasticsearch later)
  api-gateway/          Node.js GraphQL — JWT verify, field-level permission map,
                        cost/depth/pagination limits, DataLoader, rate limit skeleton
  web-app/              Next.js 16 + shadcn/ui — Design 1 homepage, Design 2
                        dashboard, mobile bottom navigation
```

Each service folder is a future separate repository (master will link them as
git submodules). No shared files between services — only contracts and the
private versioned libraries.

## What is done

### Master (56 files)
- `docker-compose.yml`: postgres (one instance, per-service databases via init
  script), mongodb, redis, rabbitmq, redpanda (Kafka API), minio, plus the 7
  Phase 1 apps; healthchecks on all 13 containers.
- Contracts: 6 `.proto` files (`platform.v1`), 5 event JSON Schemas.
- 5 private libraries with real code (not empty stubs).
- Verified: all JSON parses, compose YAML parses.

### Auth service — Go (22 files, real logic, tests pass)
- bcrypt (cost 12), timing-attack-safe login, HS256 JWT access token (15 min).
- Refresh token rotation + reuse detection (reuse revokes all sessions),
  HttpOnly cookie, 30-day customer / 7-day sensitive-role refresh lifetime.
- Gradual lockout: 1–3 fails free, then 30s → 2m → 5m → 15m → 1h → 6h → 24h,
  account + IP + device counters, reset on success, alert event at 10+.
- Multi-device limits (customer 5, seller/admin 3) with oldest-session eviction.
- RBAC matrix (`resource:action`), Postgres repository with parameterized
  queries only, migrations, in-memory dev mode without `DATABASE_URL`.
- `go vet` clean, `go build` OK, all unit tests pass, live smoke test passed.

### Notification service — Go (15 files, tests pass)
- Critical lane (verification/OTP/reset) always drains before normal lane.
- Retry with exponential backoff 5s → 30s → 2m → 10m → 1h, max 5 retries,
  then dead-letter queue with admin list + re-queue endpoints.
- Email provider interface (Resend implemented over HTTP, Brevo/SES skeletons,
  log provider for dev), English templates, in-app notifications.
- Event consumer: `user.registered` → verification email on the critical lane.
- `go vet` clean, build OK, all unit tests pass, smoke test passed.

### User / Store / Product services — Node.js/TypeScript (15 files each)
- Domain models, Postgres repositories (parameterized `$1` queries only),
  migrations with transactional outbox table, RBAC helpers, health endpoints.
- User: profile, address book, wishlist stores product IDs only (live price
  joined at the gateway — price never comes from the frontend).
- Store: atomic store + owner membership creation, seller onboarding,
  store roles (owner/manager/staff/delivery), `assertStoreScope()`.
- Product: categories/brands/variants, server-side price in minor units,
  `getServerSidePrice()` for checkout, product events, Postgres full-text search.
- `npm install` + `tsc --noEmit` typecheck passed for all three.

### API Gateway — Node.js GraphQL (17 files)
- Schema for User/Store/Product/Category/Brand/AuthPayload; no client-supplied
  price field anywhere.
- JWT verification, field-level permission map with `FORBIDDEN` errors.
- Real validation rules: max depth 7, complexity limit, pagination max 50.
- DataLoader, gRPC client interface with stub mode, rate-limit skeleton.
- Live-tested in stub mode: health, queries, pagination/depth/permission errors.

### Web app — Next.js 16 + shadcn/ui (23 files)
- Design 1 homepage (dark-blue header + search, categories, flash-sale grid,
  store cards), Design 2 dashboard (teal sidebar, stat cards, orders table).
- Mobile bottom navigation (Home/Category/Cart/Orders/Account), 44px tap
  targets, `cursor-pointer` rule, skeleton loading, button spinner.
- `next build` passed (`/` and `/dashboard` static). Placeholder data for now.

## What remains (next steps)

1. **gRPC wiring**: generate code from `master/contracts/*.proto` and implement
   real gRPC servers in each service + real clients in the gateway (currently
   interfaces/stubs). Replace `example.com` placeholder in `go_package`.
2. **Event wiring**: RabbitMQ publisher/consumer adapters (outbox relay running
   in each service), Redis lockout counters in auth, Redis rate limit in gateway.
3. **Store-scope at gateway**: populate store membership via store-service
   `CheckStoreAccess` instead of JWT claims only.
4. **Web app data**: wire GraphQL client (urql/Apollo) to the gateway, auth
   pages, real product/store data, seller dashboard pages.
5. **Repos**: create one GitHub repo per service + master with submodules;
   publish `@platform/*` libraries to GitHub Packages.
6. **Phase 2** (per plan): search, cart, inventory, order, payment (COD adapter
   first, dynamic adapter registry), shipping.

## How to run locally

Prerequisites: Docker + Docker Compose (Node 20+ and Go 1.23+ only if running
services outside Docker).

```bash
cd master
cp .env.example .env        # local-dev placeholders only; change before any real use
docker compose up -d        # infra + Phase 1 services
docker compose ps           # wait until everything is healthy
```

- Web app: http://localhost:3000
- API Gateway (GraphQL): http://localhost:4000
- RabbitMQ management: http://localhost:15672
- MinIO console: http://localhost:9001

Infra only (run services yourself): `docker compose up -d postgres mongodb redis rabbitmq redpanda minio`

Each service also runs standalone — see its own README (`npm run dev` for Node
services, `go run ./cmd/server` for Go services; auth and notification fall
back to in-memory stores when `DATABASE_URL` is unset).

Note: Docker was not available in the sandbox, so the full compose stack has
not been boot-tested end to end yet — each service was verified individually
(build/typecheck/tests/smoke). First local run may surface small wiring issues
(ports/env), which are quick fixes.

## Standalone test results — 25 December 2026 (no Docker)

Each Phase 1 service was tested separately in the sandbox (Node v24.22.1;
Go 1.23.4 fetched temporarily because Go is not preinstalled here). No real
Postgres/Redis/RabbitMQ was available, so DB-backed paths were not exercised;
services were booted in in-memory/stub mode or with a dummy `DATABASE_URL`
(the pg pool is lazy, so `/healthz` works and `/readyz` correctly returns 503).

| Service | Commands | Result | Boot + health |
|---|---|---|---|
| auth-service (Go) | `go vet ./...`, `go test ./... -count=1`, `go build ./cmd/server` | PASS (auth, lockout, service packages) | PASS — `GET /healthz` and `/health` 200 (in-memory store, throwaway `JWT_SECRET`) |
| notification-service (Go) | `go vet ./...`, `go test ./... -count=1`, `go build ./cmd/server` | PASS (events, notify, queue packages) | PASS — `GET /healthz` and `/health` 200 (log email provider) |
| user-service (Node/TS) | `npm ci`, `npm run typecheck`, `npm run build` | PASS | PASS — `/healthz` 200; `/readyz` 503 without DB (correct) |
| store-service (Node/TS) | `npm ci`, `npm run typecheck`, `npm run build` | PASS | PASS — `/healthz` 200; `/readyz` 503 without DB (correct) |
| product-service (Node/TS) | `npm ci`, `npm run typecheck`, `npm run build` | PASS | PASS — `/healthz` 200; `/readyz` 503 without DB (correct) |
| api-gateway (Node/TS) | `npm ci`, `npm run typecheck`, `npm run build` | PASS | PASS — `/healthz` 200 in stub mode; live GraphQL checks below |
| web-app (Next.js 16) | `npm ci`, `npm run typecheck`, `npm run build`, `next start` | PASS (`/` and `/dashboard` static) | PASS — `GET /` 200, `GET /dashboard` 200 |

Key logic verified:
- Auth gradual lockout schedule (30s → 2m → 5m → 15m → 1h → 6h → 24h),
  grace/reset/independent counters, alert threshold, login lockout,
  refresh rotation + reuse detection (reuse revokes sessions), device limit,
  logout revocation — existing unit tests, all passing.
- Notification backoff schedule (5s → 30s → 2m → 10m → 1h, max 5 retries),
  retry → DLQ → admin re-queue (double re-queue rejected), critical lane
  drains first, `user.registered` → verification email — existing unit
  tests, all passing.
- Gateway GraphQL limits, live against the running stub gateway: normal
  `categories` query OK; `products(first: 51)` rejected
  `PAGINATION_LIMIT_EXCEEDED`; depth-8 nested query rejected
  `QUERY_TOO_DEEP` (max 7); aliased high-cost query rejected
  `QUERY_TOO_COMPLEX` (10530 > 1000).
- Product price server-side only: `effectivePriceMinor` returns the stored
  price (variant override wins), negative/float prices rejected;
  `addToWishlist(productId)` takes no price; the only client-supplied price
  in the schema is a seller setting their own product price
  (`CreateProductInput.priceMinor`, store-scoped mutation). No checkout
  exists yet (Phase 2), so no client charge amount exists anywhere.

Bug found and fixed during testing:
- Compose sets `HEALTH_PORT` for every service and health-checks
  `GET /health`, but the Go services only read `HTTP_PORT` and only served
  `/healthz`; notification-service also defaulted to 8082 (user-service's
  port) instead of 8085. Under Docker its healthcheck would have failed.
  Fixed: both Go services now read `HEALTH_PORT` (falling back to
  `HTTP_PORT`), notification defaults to 8085, both serve `/health` as an
  alias of `/healthz`; `.env.example`, Dockerfile `EXPOSE` and README
  updated to match. Re-ran vet/test/build and health checks — all pass.

Honest limitations:
- No Docker here or on Rasel's PC yet, so the full compose stack, real
  Postgres migrations/repositories, Redis and RabbitMQ wiring remain
  untested end to end. Node services have no unit-test suite yet (typecheck
  + build + health only); their repository SQL is verified by types, not
  by a live database.
- gRPC is still interface/stub level (proto code generation is the next
  wiring step); gateway runs in stub mode; web-app uses placeholder data.
