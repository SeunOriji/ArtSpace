import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | undefined;

/** The raw owner connection. Only for reads that need no user context. */
export function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = neon(url);
  }
  return client;
}

type Sql = NeonQueryFunction<false, false>;
type Query = ReturnType<Sql>;

/**
 * Runs queries in one transaction as the restricted `app_user` role, acting for
 * `userId`. Row-level security then limits writes to that user's own rows.
 * Returns the rows of each query you pass, in order.
 */
export async function asUser(userId: string, build: (sql: Sql) => Query[]) {
  const sql = db();
  const results = await sql.transaction([
    sql`select set_config('app.user_id', ${userId}, true)`,
    sql`set local role app_user`,
    ...build(sql),
  ]);
  return results.slice(2) as Record<string, unknown>[][];
}

/** Reads as a visitor (signed out when userId is null), so row-level security decides what's visible. */
export function asViewer(userId: string | null, build: (sql: Sql) => Query[]) {
  return asUser(userId ?? "", build);
}

/** Postgres unique-violation error code. */
export function isUniqueViolation(err: unknown, constraint?: string) {
  const e = err as { code?: string; constraint?: string };
  return e?.code === "23505" && (!constraint || e.constraint === constraint);
}
