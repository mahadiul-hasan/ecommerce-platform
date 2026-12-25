# Platform Master Repository

Orchestration repository for a multi-vendor e-commerce marketplace
(Amazon/Daraz-style): many independent stores, each with its own products,
orders, and (in a later phase) its own AI chat agent.

This repository contains **no business logic**. It holds only:

- `docker-compose.yml` — local development stack (infrastructure + Phase 1 and Phase 2 services)
- `contracts/` — the only shared definitions: gRPC `.proto` files and event JSON Schemas
- `libs/` — private, versioned TypeScript libraries (`@platform/*`) consumed as
  pinned dependencies, never as copied/shared source files
- `scripts/` — database initialisation and local dev helpers
- `.env.example` — local development configuration template (placeholders only)

## Architecture rules (non-negotiable)

1. **Independent services.** Every service is its own repository, its own
   database, and its own deployment. A service never reads another service's
   database directly.
2. **No shared files.** Services share only contracts (proto files, event
   schemas) and private versioned libraries from `libs/`, consumed at a pinned
   version. Duplicating a small utility inside a service is acceptable;
   coupling services through shared source is not.
3. **Frontend talks only to the API Gateway.** Web (Next.js) and mobile use
   GraphQL against the gateway only. No REST/gRPC calls from clients to
   individual services.
4. **Service-to-service:** gRPC for synchronous request/response,
   events (RabbitMQ for tasks, Kafka/Redpanda as the event backbone) for
   asynchronous "something happened" notifications. Events are published via
   the transactional outbox pattern; consumers are idempotent (dedupe by
   `eventId`).
5. **English only.** All code, comments, identifiers, and website copy are in
   English.
6. **Payment is adapter-based; Cash on Delivery (COD) is the first adapter.**
   Enabled methods are managed by the super admin only
   (`payment:manage_methods`); provider credentials are referenced by secret
   name and never stored or returned in plaintext. Other gateways plug in as
   new adapters without changing order logic.
7. **Prices are never trusted from the frontend.** Prices, discounts, and
   totals are always read and computed server-side from the product/order
   services at checkout time. A client may send product IDs and quantities —
   never amounts.
8. **RBAC everywhere.** Permissions are named `resource:action`
   (e.g. `product:create`, `order:read`). Store-scoped actions additionally
   require that the actor belongs to that store. See
   `libs/contracts/src/permissions.ts` for the canonical list.
9. **Gradual login lockout.** Repeated failed logins trigger progressively
   longer lockouts (implemented in the auth service), on top of rate limiting
   at the gateway.
10. **GraphQL cost limits.** The gateway enforces query depth and cost limits
    (`GRAPHQL_MAX_DEPTH`, `GRAPHQL_COST_LIMIT`) plus rate limiting.
11. **SQL injection prevention.** Parameterized queries only — never string
    interpolation of values into SQL. `libs/db` enforces this pattern.

## Services (18 total)

| # | Service | Stack | Database | Phase | Responsibility |
|---|---------|-------|----------|-------|----------------|
| 1 | api-gateway | Node.js | Redis | 1 | Only GraphQL entry point; JWT check, rate limit, cost limit, gRPC routing |
| 2 | auth-service | Go | PostgreSQL | 1 | Register, login, JWT access/refresh, email verification, password reset, gradual lockout |
| 3 | user-service | Node.js | PostgreSQL | 1 | Profile, address book, wishlist, roles |
| 4 | store-service | Node.js | PostgreSQL | 1 | Store creation/profile, seller onboarding, commission, store members |
| 5 | product-service | Node.js | PostgreSQL + MongoDB | 1 | Products, categories, brands, variants, attributes, server-side prices |
| 6 | notification-service | Go | PostgreSQL + Redis | 1 | Email/in-app/push; instant critical queue, retry with backoff, dead-letter queue |
| — | web-app | Next.js | — | 1 | Storefront, seller dashboard, admin panel (GraphQL only) |
| 7 | inventory-service | Node.js | PostgreSQL + Redis | 2 | Per-store stock per variant, reservations with expiry, movement audit, low-stock alerts |
| 8 | search-service | Node.js | Elasticsearch | 2 | Full-text search, filters, sort, autocomplete |
| 9 | cart-service | Node.js | Redis + PostgreSQL | 2 | Guest + customer cart (ids + quantities only, never prices), guest-cart merge on login, multi-store grouping, expiry |
| 10 | order-service | Node.js | PostgreSQL | 2 | Checkout (idempotency key, no client amounts), per-store order split, status machine, server-side totals |
| 11 | payment-service | Node.js | PostgreSQL | 2 | Adapter-based payments (COD first), super-admin method management, webhook/verify/refund, COD collection confirmation |
| 12 | shipping-service | Node.js | PostgreSQL | 2 | Delivery zones + charges (per-store + platform default), charge quotes, shipments, delivery-person assignment and tracking |
| 13 | promotion-service | Node.js | PostgreSQL + Redis | 3 | Coupons, flash sales, campaigns |
| 14 | review-service | Node.js | MongoDB | 3 | Product reviews, store ratings, verified purchase |
| 15 | ai-agent-service | Python | PostgreSQL + vector DB | 3 | Per-store AI chat agent on the store owner's own API key |
| 16 | recommendation-service | Python | MongoDB + Redis | 3 | "For you", similar products, trending |
| 17 | media-service | Go | S3-compatible storage | 2 | Image upload, resize/compress, CDN URLs |
| 18 | analytics-service | Python | PostgreSQL | 3 | Admin reports, seller performance, moderation queue |

> The gateway and web app are clients/orchestrators; the remaining services
> own their data. The compose file runs the Phase 1 services (1–6 plus the
> web app) and the Phase 2 services built so far: cart, inventory, order,
> payment and shipping. Search and media (also Phase 2) are not in the
> compose file yet.

## Repository layout (expected on disk)

Each service lives in its **own repository**, checked out as a sibling of this
master repository. `docker-compose.yml` builds them from `../ecommerce-<service>`:

```text
ecommerce-platform/       <- parent folder (not a repo)
  ecommerce-platform/     <- this repository (master)
    docker-compose.yml
    contracts/            <- .proto files + event JSON Schemas
    libs/                 <- @platform/* private libraries
    scripts/
  ecommerce-auth-service/           <- separate repo
  ecommerce-user-service/           <- separate repo
  ecommerce-store-service/          <- separate repo
  ecommerce-product-service/        <- separate repo
  ecommerce-notification-service/   <- separate repo
  ecommerce-api-gateway/            <- separate repo
  ecommerce-web-app/                <- separate repo
  ecommerce-cart-service/           <- separate repo (Phase 2)
  ecommerce-inventory-service/      <- separate repo (Phase 2)
  ecommerce-order-service/          <- separate repo (Phase 2)
  ecommerce-payment-service/        <- separate repo (Phase 2)
  ecommerce-shipping-service/       <- separate repo (Phase 2)
```

> **Sandbox layout note:** while Phase 2 is being built in the sandbox, the
> service folders are named `cart-service`, `inventory-service`,
> `order-service`, `payment-service` and `shipping-service` (no
> `ecommerce-` prefix), and the Phase 2 build contexts in
> `docker-compose.yml` point at those sandbox folders (`../cart-service`
> etc.). On delivery the folders are renamed to `ecommerce-cart-service`
> etc. (like the Phase 1 repositories above) and the build contexts are
> updated to match.

### Submodule plan

Once each service has its own remote repository, link them into this master
repo as git submodules so the whole system can be cloned and run with one
command, while every service still deploys independently from its own repo:

```bash
# One-time, after creating each service repository:
git submodule add https://github.com/mahadiul-hasan/ecommerce-auth-service.git ../ecommerce-auth-service
git submodule add https://github.com/mahadiul-hasan/ecommerce-user-service.git ../ecommerce-user-service
# ... repeat for every service

# Clone everything on a new machine:
git clone --recurse-submodules <master-repo-url>

# Update all services to their latest committed state:
git submodule update --remote --merge
```

The master repo pins each submodule to a known-good commit, so a fresh clone
always reproduces a working combination. Day-to-day service development
happens inside the service repo itself, not through the master repo.

## Running locally

Prerequisites: Docker with Compose v2.

```bash
cd master
cp .env.example .env        # local placeholders only; edit if ports clash

# 1) Infrastructure only (Postgres, MongoDB, Redis, RabbitMQ, Redpanda, MinIO)
docker compose up -d postgres mongodb redis rabbitmq redpanda minio

# 2) Everything, including Phase 1 and Phase 2 services
#    (requires the sibling service repos listed above, each with a Dockerfile)
docker compose up -d --build

docker compose ps           # health status
docker compose logs -f api-gateway
docker compose down         # stop (add -v to also delete local data volumes)
```

Or use the helper: `./scripts/dev.sh up|down|ps|logs [service]`.

### Local ports

| Component | Port(s) | Notes |
|-----------|---------|-------|
| web-app | 3000 | Next.js storefront/dashboard |
| api-gateway | 4000 | GraphQL at `http://localhost:4000/graphql` |
| auth-service | 50051 (gRPC), 8081 (health) | |
| user-service | 50052 (gRPC), 8082 (health) | |
| store-service | 50053 (gRPC), 8083 (health) | |
| product-service | 50054 (gRPC), 8084 (health) | |
| notification-service | 50055 (gRPC), 8085 (health) | |
| cart-service | 50056 (gRPC), 8086 (health) | Phase 2 |
| inventory-service | 50057 (gRPC), 8087 (health) | Phase 2 |
| order-service | 50058 (gRPC), 8088 (health) | Phase 2 |
| payment-service | 50059 (gRPC), 8089 (health) | Phase 2 |
| shipping-service | 50060 (gRPC), 8090 (health) | Phase 2 |
| PostgreSQL | 5432 | One instance locally; one database per service |
| MongoDB | 27017 | Product attributes, reviews, recommendations |
| Redis | 6379 | Cache, cart, rate limiting, sessions |
| RabbitMQ | 5672, 15672 | AMQP + management UI |
| Redpanda (Kafka API) | 9092, 9644 | Event backbone; admin API on 9644 |
| MinIO | 9000, 9001 | S3-compatible storage + console |

Every service must expose `GET /health` on its health port (see
`libs/common` for a ready-made handler) and its image must contain `wget`
(or adjust the compose healthcheck). Only the gateway and web app are meant
to be reachable from outside in production; service ports are published
locally for debugging only.

### Databases

Locally there is **one PostgreSQL instance** with a **separate database per
service** (`auth_db`, `user_db`, `store_db`, `product_db`,
`notification_db` for Phase 1; `cart_db`, `inventory_db`, `order_db`,
`payment_db`, `shipping_db` for Phase 2; plus the later-phase databases),
created by
`scripts/init-databases.sql`. That script runs only when the Postgres data
volume is first created; to re-run it, remove the volume
(`docker compose down -v`) — this deletes local data. In production each
service gets its own database credentials with access to its database only.

## Contracts

- `contracts/*.proto` — gRPC service definitions, package `platform.v1`
  (Phase 1: `common`, `auth`, `user`, `store`, `product`, `notification`;
  Phase 2: `cart`, `inventory`, `order`, `payment`, `shipping`).
  Each service generates code for its own language from these files
  (`./scripts/generate-protos.sh` shows the expected tooling). Breaking
  changes require a new package version (`platform.v2`); the old version
  keeps running during migration.
- `contracts/events/*.json` — JSON Schemas for domain events (Phase 1:
  `user.registered`, `product.created/updated`, `store.created`,
  `notification.requested`; Phase 2: `order.placed`,
  `order.status_changed`, `payment.initiated`, `payment.confirmed`,
  `stock.reserved`, `stock.released`, `shipment.created`,
  `shipment.status_changed`). Every event has
  `eventId`, `eventType`, `occurredAt`, `version`, `producer`, and `payload`.
  Consumers must be idempotent: dedupe on `eventId`.

## Private libraries (`libs/`)

| Package | Purpose |
|---------|---------|
| `@platform/contracts` | Event type definitions, permission constants (`resource:action`), role constants |
| `@platform/common` | Logger, `AppError`, env config loader/validation, pagination, health handler |
| `@platform/auth-client` | JWT verification, permission checks, store-scope checks |
| `@platform/events` | RabbitMQ publish/subscribe, outbox pattern helpers, idempotency dedupe |
| `@platform/db` | Postgres pool (parameterized queries only), Redis client, migration runner |

Libraries are published to a private registry with semantic versions; each
service pins an exact version in its own `package.json`. A library change
never silently reaches a service — the service upgrades deliberately.
Go/Python services implement the same contracts natively; these TypeScript
libraries serve the Node.js services, gateway, and web app tooling.

## Security baseline

- Secrets come from environment variables only. `.env` is git-ignored;
  `.env.example` contains local-dev placeholders, never real credentials.
- Passwords are hashed (argon2/bcrypt) in the auth service; JWT access tokens
  are short-lived, refresh tokens rotate and are revocable.
- Gradual login lockout + gateway rate limiting + GraphQL depth/cost limits.
- Parameterized SQL only; validate all input at service boundaries.
- Store owners' third-party API keys (later AI phase) are encrypted at rest
  and never sent to the frontend.

## Wiring status (25 December 2026)

All 12 services now talk to each other for real:

- **gRPC**: every service runs a real gRPC server (Node: `@grpc/grpc-js` +
  `@grpc/proto-loader` dynamic loading; Go: generated code committed, no
  protoc needed to build). Each service vendors its protos in `contracts/`
  (copied from here — master stays the source of truth; re-sync on change).
  Caller identity travels as metadata (`x-user-id`, `x-permissions`,
  `x-store-ids`, `x-roles`); deadlines default to 5s.
- **Peer opt-in**: a service calls a peer over gRPC only when that peer's
  `*_SERVICE_ADDR` env var is explicitly set (compose sets them all).
  Unset = standalone mode with in-memory/stub providers, so services can be
  run 2-3 at a time on a small PC and wired one by one.
- **Events**: transactional outbox -> relay -> RabbitMQ topic exchange
  `platform.events` (routing key = event type, envelope
  `{eventId,eventType,occurredAt,version,producer,payload}`), persistent +
  publisher confirms. No `RABBITMQ_URL` = no-op logger publisher; the
  service still boots. Consumers: notification (user/order/payment
  events), inventory (order cancelled -> release reservations), order
  (payment.confirmed -> paid), shipping (order shipped -> ensure shipment).
- **Gateway**: real gRPC resolvers with per-service stub fallback,
  `checkoutMultiStore` returns every per-store order, store-scope verified
  via store-service `CheckStoreAccess` when wired.
- **Web app**: real GraphQL data everywhere; graceful "service
  unavailable" state when the gateway is down; no placeholder data.

Verified without Docker: `node master/scripts/wiring-integration-test.mjs`
boots the 8 Node services + gateway in-memory, seeds store/product/stock/
zone/address over gRPC, and runs a GraphQL checkout end to end (server-side
totals, stock reservation, idempotent replay, COD initiation). Auth
register/login/logout verified through the gateway against the real Go
auth-service. Live Postgres/RabbitMQ paths are typechecked and unit-tested
with fakes, not yet run against real infrastructure.
