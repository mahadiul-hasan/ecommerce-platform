# @platform/db

Database helpers for Node.js services. Private package; services pin an
exact version.

- `createPostgresPool({ connectionString, logger })`, `query` / `queryOne`,
  `withTransaction`.
- **Parameterized queries only.** Values are always bound as `$1, $2, ...`;
  string interpolation of values into SQL is forbidden. The `sql` tagged
  template parameterizes interpolations automatically:

  ```ts
  const rows = await sql(pool)`SELECT * FROM products WHERE store_id = ${storeId}`;
  ```

- `createRedisClient(url, logger)` and `cacheAside(redis, key, ttl, loader)`.
- `runMigrations(pool, dir, logger)` — forward-only `NNN_name.sql` migrations,
  each in its own transaction, checksum-recorded in `schema_migrations`.
  Applied migrations are never edited; migrations stay additive so deploys
  are data-safe.
