import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool } from "pg";
import type { Logger } from "@platform/common";
import { query, withTransaction } from "./postgres";

/**
 * Minimal forward-only migration runner (skeleton).
 *
 * Convention: a service keeps `migrations/001_*.sql`, `002_*.sql`, ... in
 * its own repo. Each file runs once, in name order, inside its own
 * transaction, and is recorded with a checksum in `schema_migrations`.
 * Applied migrations are never edited — write a new one instead.
 * Migrations must be additive/backward-compatible so old and new code can
 * run side by side during a deploy (data-safe updates).
 */
export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export async function runMigrations(
  pool: Pool,
  migrationsDir: string,
  logger?: Logger,
): Promise<MigrationResult> {
  await query(
    pool,
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name TEXT PRIMARY KEY,
       checksum TEXT NOT NULL,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
  );

  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const done = new Map(
    (await query<{ name: string; checksum: string }>(
      pool,
      "SELECT name, checksum FROM schema_migrations",
    )).map((r) => [r.name, r.checksum]),
  );

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    const sqlText = await readFile(join(migrationsDir, file), "utf8");
    const checksum = createHash("sha256").update(sqlText).digest("hex");
    const existing = done.get(file);
    if (existing) {
      if (existing !== checksum) {
        throw new Error(
          `Migration ${file} was already applied but its content changed. ` +
            "Never edit an applied migration; add a new one.",
        );
      }
      skipped.push(file);
      continue;
    }
    await withTransaction(pool, async (client) => {
      await client.query(sqlText);
      await client.query(
        "INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)",
        [file, checksum],
      );
    });
    logger?.info("Migration applied", { file });
    applied.push(file);
  }

  return { applied, skipped };
}
