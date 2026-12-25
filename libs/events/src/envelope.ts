import { randomUUID } from "node:crypto";
import type { EventEnvelope } from "@platform/contracts";

/** Build a complete event envelope ready for publishing. */
export function createEvent<TPayload>(
  eventType: string,
  version: number,
  producer: string,
  payload: TPayload,
): EventEnvelope<TPayload> {
  return {
    eventId: randomUUID(),
    eventType,
    occurredAt: new Date().toISOString(),
    version,
    producer,
    payload,
  };
}
