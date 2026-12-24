// Applies new files from supabase/migrations to the live database, in name order.
// Vercel runs it before each production build, so merging a pull request updates both.
// Each file runs once. If one fails, none are applied, the build stops and the old site stays up.
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const force = process.argv.includes("--force");
if (process.env.VERCEL_ENV !== "production" && !force) {
  console.log("Not a production build, so the database stays as it is.");
  process.exit(0);
}
const url = process.env.POSTGRES_URL_NON_POOLING;
if (!url) throw new Error("POSTGRES_URL_NON_POOLING is not set. Connect the database in Vercel.");

const address = new URL(url);
const local = ["localhost", "127.0.0.1"].includes(address.hostname);
const sql = postgres({
  host: address.hostname,
  port: Number(address.port || 5432),
  database: address.pathname.slice(1),
  username: decodeURIComponent(address.username),
  password: decodeURIComponent(address.password),
  ssl: local ? false : "require",
  max: 1,
  onnotice: () => {},
});

try {
  const folder = new URL("../supabase/migrations/", import.meta.url);
  const files = (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort();
  await sql.begin(async (tx) => {
    // Two builds at once take turns.
    await tx`select pg_advisory_xact_lock(5150)`;
    await tx`create schema if not exists private`;
    await tx`create table if not exists private.migrations (
      name text primary key, applied_at timestamptz not null default now()
    )`;
    const done = new Set((await tx`select name from private.migrations`).map((row) => row.name));
    for (const name of files) {
      if (done.has(name)) continue;
      await tx.unsafe(await readFile(new URL(name, folder), "utf8"));
      await tx`insert into private.migrations (name) values (${name})`;
      console.log(`Applied ${name}`);
    }
  });
  console.log("The database is up to date.");
} finally {
  await sql.end();
}
