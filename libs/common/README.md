# @platform/common

Cross-service building blocks for Node.js services. Private package;
services pin an exact version.

- `createLogger({ service, level })` — structured JSON logger with `child()`.
- `AppError` — typed errors (`VALIDATION_ERROR`, `FORBIDDEN`, ...) with HTTP
  status mapping and a safe `toJSON()` for clients.
- `loadConfig(schema)` — env config loader; fails fast listing every missing
  or invalid variable. Secrets come from the environment only.
- `normalizePageRequest` / `paginate` — 1-based pagination, page size capped
  at 100 (default 10).
- `createHealthHandler(service, checks)` — `GET /health` handler for the
  service health port polled by docker-compose.
