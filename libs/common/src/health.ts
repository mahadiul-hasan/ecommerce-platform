import type { IncomingMessage, ServerResponse } from "node:http";

/**
 * Framework-agnostic health handler. Every service exposes GET /health on
 * its HEALTH_PORT; docker-compose and the load balancer poll it.
 *
 *   const checks = { database: () => pool.query("SELECT 1").then(() => true) };
 *   http.createServer(createHealthHandler("user-service", checks)).listen(8082);
 */
export type HealthCheck = () => Promise<boolean> | boolean;

export function createHealthHandler(
  service: string,
  checks: Record<string, HealthCheck> = {},
) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.url !== "/health" && req.url !== "/healthz") {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "not found" }));
      return;
    }
    const results: Record<string, "ok" | "error"> = {};
    let healthy = true;
    for (const [name, check] of Object.entries(checks)) {
      try {
        results[name] = (await check()) ? "ok" : "error";
      } catch {
        results[name] = "error";
      }
      if (results[name] === "error") healthy = false;
    }
    res.writeHead(healthy ? 200 : 503, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        status: healthy ? "ok" : "error",
        service,
        timestamp: new Date().toISOString(),
        checks: results,
      }),
    );
  };
}
