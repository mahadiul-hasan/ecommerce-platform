/**
 * Idempotency dedupe for event consumers. Delivery is at-least-once, so a
 * consumer records each processed eventId and skips duplicates.
 *
 * Production implementations back this with the service's own database
 * (processed_events table, inserted in the same transaction as the side
 * effect) or Redis with a TTL. The in-memory version is for tests/local dev.
 */
export interface IdempotencyStore {
  /** Returns true the first time an ID is seen, false for duplicates. */
  claim(eventId: string): Promise<boolean>;
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly seen = new Map<string, number>();

  constructor(private readonly ttlMs = 24 * 60 * 60 * 1000) {}

  async claim(eventId: string): Promise<boolean> {
    const now = Date.now();
    for (const [id, at] of this.seen) {
      if (now - at > this.ttlMs) this.seen.delete(id);
    }
    if (this.seen.has(eventId)) return false;
    this.seen.set(eventId, now);
    return true;
  }
}

/** Minimal Redis-like surface (ioredis-compatible) for a shared store. */
export interface RedisLike {
  set(key: string, value: string, mode: "EX", seconds: number, nx: "NX"): Promise<string | null>;
}

export class RedisIdempotencyStore implements IdempotencyStore {
  constructor(
    private readonly redis: RedisLike,
    private readonly prefix = "processed-event:",
    private readonly ttlSeconds = 7 * 24 * 60 * 60,
  ) {}

  async claim(eventId: string): Promise<boolean> {
    const result = await this.redis.set(
      `${this.prefix}${eventId}`,
      "1",
      "EX",
      this.ttlSeconds,
      "NX",
    );
    return result === "OK";
  }
}

/** Wrap a handler so duplicate deliveries are skipped automatically. */
export function idempotent<TEvent extends { eventId: string }>(
  store: IdempotencyStore,
  handler: (event: TEvent) => Promise<void>,
): (event: TEvent) => Promise<void> {
  return async (event) => {
    if (!(await store.claim(event.eventId))) return; // duplicate: skip
    await handler(event);
  };
}
