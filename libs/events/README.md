# @platform/events

Event publishing/consuming helpers for Node.js services. Private package;
services pin an exact version.

- `createEvent(type, version, producer, payload)` — builds the standard
  envelope (`eventId`, `occurredAt`, ...).
- `connectEventBus(rabbitUrl, logger)` — topic exchange `platform.events`,
  routing key = event type; each consumer queue gets a `<queue>.dlq`
  dead-letter queue. Handler failures nack to the DLQ (no poison loops).
- Transactional outbox: implement `OutboxRepository` against your own DB,
  insert the event in the same transaction as the domain change, and run
  `createOutboxRelay(repo, bus, logger).start()`.
- Idempotency: wrap consumers with `idempotent(store, handler)` using
  `RedisIdempotencyStore` (or a DB-backed store). Delivery is at-least-once.
