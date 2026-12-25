import { Pool, type PoolClient, type QueryResultRow } from "pg";
import type { Logger } from "@platform/common";

/**
 * PostgreSQL access. SQL INJECTION RULE — parameterized queries only:
 *
 *   // CORRECT: values travel as parameters ($1, $2, ...)
 *   await query(pool, "SELECT * FROM products WHERE id = $1", [productId]);
 *
 *   // FORBIDDEN: interpolating values into the SQL string
 *   await query(pool, `SELECT * FROM products WHERE id = '${productId}'`);
 *
 * Identifiers (table/column names) can never be parameters; when one must
 * be dynamic, choose it from a fixed allow-list in code, never from input.
 */
export interface PostgresOptions {
  connectionString: string;
  max?: number;
  logger?: Logger;
}

export function createPostgresPool(options: PostgresOptions): Pool {
  const pool = new Pool({
    connectionString: options.connectionString,
    max: options.max ?? 10,
  });
  pool.on("error", (err) => {
    options.logger?.error("Idle Postgres client error", { err: String(err) });
  });
  return pool;
}

/** Run a parameterized query. `values` are bound by the driver, never
 *  concatenated into `text`. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  pool: Pool | PoolClient,
  text: string,
  values: readonly unknown[] = [],
): Promise<T[]> {
  const result = await pool.query<T>(text, values as unknown[]);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  pool: Pool | PoolClient,
  text: string,
  values: readonly unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(pool, text, values);
  return rows[0] ?? null;
}

/**
 * Tagged-template helper that parameterizes every interpolated value:
 *
 *   const rows = await sql(pool)`SELECT * FROM products WHERE store_id = ${storeId} AND price_minor >= ${minPrice}`;
 *
 * becomes "... WHERE store_id = $1 AND price_minor >= $2" with bound values.
 * This makes the safe way the easy way; raw string building stays forbidden.
 */
export function sql(pool: Pool | PoolClient) {
  return async <T extends QueryResultRow = QueryResultRow>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0] ?? "";
    values.forEach((_, i) => {
      text += `$${i + 1}` + (strings[i + 1] ?? "");
    });
    return query<T>(pool, text, values);
  };
}

/** Run `fn` inside a transaction; commits on success, rolls back on throw. */
export async function withTransaction<T>(
  pool: Pool,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
