# Contracts

The only definitions shared between services. Everything else is private to
a service repository or consumed as a pinned `@platform/*` library version.

- `*.proto` — gRPC contracts, package `platform.v1`. Each service generates
  code for its own language (see `../scripts/generate-protos.sh`).
  `go_package` currently points at the `example.com` placeholder; replace it
  with the real module path when the contracts repository is published.
- `events/*.json` — JSON Schemas (draft 2020-12) for domain events. Every
  event carries `eventId` (UUID), `eventType`, `occurredAt` (ISO 8601),
  `version`, `producer`, and `payload`.

Phase 1 contracts: `common`, `auth`, `user`, `store`, `product`,
`notification` protos; `user.registered`, `product.created`,
`product.updated`, `store.created`, `notification.requested` events.
Phase 2 contracts: `cart`, `inventory`, `order`, `payment`, `shipping`
protos; `order.placed`, `order.status_changed`, `payment.initiated`,
`payment.confirmed`, `stock.reserved`, `stock.released`,
`shipment.created`, `shipment.status_changed` events.

Rules:

1. Additive changes only within a version (new optional fields, new RPCs).
   Breaking changes create `platform.v2` / event `version: 2`; the old
   version keeps running during migration.
2. Events are published through the transactional outbox pattern.
3. Consumers are idempotent and dedupe on `eventId`.
4. Money is integer minor units + ISO 4217 currency. Prices are always read
   server-side; clients never supply amounts.
