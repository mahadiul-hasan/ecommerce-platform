import amqp, { type ConsumeMessage } from "amqplib";
import type { EventEnvelope } from "@platform/contracts";
import type { Logger } from "@platform/common";

/**
 * RabbitMQ topic-exchange helpers.
 *
 * Topology: one durable topic exchange ("platform.events"), routing key =
 * event type (e.g. "product.created"). Each consumer declares its own
 * durable queue bound to the patterns it cares about, with a dead-letter
 * queue ("<queue>.dlq") so poison messages are parked, not lost.
 */
export const EVENTS_EXCHANGE = "platform.events";

export interface EventBus {
  publish<TPayload>(event: EventEnvelope<TPayload>): Promise<void>;
  subscribe<TPayload>(
    queue: string,
    routingPatterns: string[],
    handler: (event: EventEnvelope<TPayload>) => Promise<void>,
  ): Promise<void>;
  close(): Promise<void>;
}

export async function connectEventBus(
  url: string,
  logger: Logger,
): Promise<EventBus> {
  const connection = await amqp.connect(url);
  const channel = await connection.createChannel();
  await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
  await channel.prefetch(10);

  connection.on("error", (err) => logger.error("RabbitMQ connection error", { err: String(err) }));
  connection.on("close", () => logger.warn("RabbitMQ connection closed"));

  return {
    async publish(event) {
      const body = Buffer.from(JSON.stringify(event));
      const ok = channel.publish(EVENTS_EXCHANGE, event.eventType, body, {
        persistent: true,
        contentType: "application/json",
        messageId: event.eventId,
        timestamp: Date.now(),
      });
      if (!ok) {
        // Publisher backpressure: wait for the channel to drain.
        await new Promise<void>((resolve) => channel.once("drain", resolve));
      }
    },

    async subscribe(queue, routingPatterns, handler) {
      const dlq = `${queue}.dlq`;
      await channel.assertQueue(dlq, { durable: true });
      await channel.assertQueue(queue, {
        durable: true,
        deadLetterExchange: "",
        deadLetterRoutingKey: dlq,
      });
      for (const pattern of routingPatterns) {
        await channel.bindQueue(queue, EVENTS_EXCHANGE, pattern);
      }
      await channel.consume(queue, async (msg: ConsumeMessage | null) => {
        if (!msg) return;
        try {
          const event = JSON.parse(msg.content.toString("utf8")) as EventEnvelope<unknown>;
          await handler(event as never);
          channel.ack(msg);
        } catch (err) {
          logger.error("Event handler failed; sending to DLQ", {
            queue,
            routingKey: msg.fields.routingKey,
            err: String(err),
          });
          // No requeue: the message goes to the DLQ for inspection/replay.
          // Transient failures should be retried inside the handler or via
          // a delayed-retry queue in the consuming service.
          channel.nack(msg, false, false);
        }
      });
      logger.info("Subscribed to events", { queue, routingPatterns });
    },

    async close() {
      await channel.close().catch(() => undefined);
      await connection.close().catch(() => undefined);
    },
  };
}
