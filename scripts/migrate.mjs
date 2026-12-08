// Applies new SQL files from db/migrations in name order, once each.
// Run with: npm run db:migrate  (loads .env.local; uses the direct, unpooled connection)
import { readdir, readFile } from "node:fs/promises";
import { Pool } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL_UNPOOLED is not set. Run `vercel env pull .env.local` first.");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
const dir = new URL("../db/migrations/", import.meta.url);

try {
  await pool.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())"
  );
  const { rows } = await pool.query("select name from schema_migrations");
  const applied = new Set(rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(new URL(file, dir), "utf8");
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`applied ${file}`);
    } catch (err) {
      await client.query("rollback");
      throw new Error(`${file} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }
  console.log("database is up to date");
} finally {
  await pool.end();
}
