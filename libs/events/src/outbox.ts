import type { EventEnvelope } from "@platform/contracts";
import type { Logger } from "@platform/common";
import type { EventBus } from "./rabbitmq";

/**
 * Transactional outbox pattern.
 *
 * A service writes the domain change AND an outbox row in the same database
 * transaction, so an event is never lost and never published for a change
 * that rolled back. A relay loop then publishes pending rows and marks
 * them sent. Delivery is at-least-once: consumers MUST dedupe on eventId
 * (see ./idempotency).
 *
 * Suggested table (created by each service's own migrations):
 *   CREATE TABLE outbox_events (
 *     id           UUID PRIMARY KEY,          -- = eventId
 *     event_type   TEXT NOT NULL,
 *     version      INT  NOT NULL,
 *     producer     TEXT NOT NULL,
 *     payload      JSONB NOT NULL,
 *     occurred_at  TIMESTAMPTZ NOT NULL,
 *     published_at TIMESTAMPTZ,
 *     attempts     INT NOT NULL DEFAULT 0
 *   );
 */
export interface OutboxRecord {
  eventId: string;
  eventType: string;
  version: number;
  producer: string;
  payload: unknown;
  occurredAt: string;
  attempts: number;
}

/** Implemented by each service against its own database. All queries must
 *  be parameterized (see @platform/db). */
export interface OutboxRepository {
  /** Insert inside the caller's transaction. */
  insert(event: EventEnvelope<unknown>): Promise<void>;
  /** Oldest unpublished rows, e.g. SELECT ... WHERE published_at IS NULL
   *  ORDER BY occurred_at LIMIT $1 FOR UPDATE SKIP LOCKED. */
  fetchPending(limit: number): Promise<OutboxRecord[]>;
  markPublished(eventId: string): Promise<void>;
  markFailed(eventId: string): Promise<void>;
}

export interface OutboxRelay {
  /** Publish one batch; returns how many events were published. */
  publishPendingBatch(): Promise<number>;
  start(intervalMs?: number): void;
  stop(): void;
}

export function createOutboxRelay(
  repository: OutboxRepository,
  bus: EventBus,
  logger: Logger,
  batchSize = 50,
): OutboxRelay {
  let timer: NodeJS.Timeout | null = null;

  const publishPendingBatch = async (): Promise<number> => {
    const pending = await repository.fetchPending(batchSize);
    let published = 0;
    for (const record of pending) {
      try {
        await bus.publish({
          eventId: record.eventId,
          eventType: record.eventType,
          occurredAt: record.occurredAt,
          version: record.version,
          producer: record.producer,
          payload: record.payload,
        });
        await repository.markPublished(record.eventId);
        published += 1;
      } catch (err) {
        logger.error("Outbox publish failed", { eventId: record.eventId, err: String(err) });
        await repository.markFailed(record.eventId).catch(() => undefined);
      }
    }
    return published;
  };

  return {
    publishPendingBatch,
    start(intervalMs = 1000) {
      if (timer) return;
      timer = setInterval(() => {
        publishPendingBatch().catch((err) =>
          logger.error("Outbox relay tick failed", { err: String(err) }),
        );
      }, intervalMs);
      timer.unref?.();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
