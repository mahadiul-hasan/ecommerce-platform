import Redis from "ioredis";
import type { Logger } from "@platform/common";

/** Create a Redis client (cache, rate limiting, sessions, dedupe). */
export function createRedisClient(url: string, logger?: Logger): Redis {
  const client = new Redis(url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
  });
  client.on("error", (err) => logger?.error("Redis error", { err: String(err) }));
  client.on("ready", () => logger?.info("Redis ready"));
  return client;
}

/** Cache-aside helper: return the cached JSON value or compute, store, return. */
export async function cacheAside<T>(
  redis: Redis,
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const cached = await redis.get(key);
  if (cached !== null) return JSON.parse(cached) as T;
  const value = await loader();
  await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
  return value;
}
