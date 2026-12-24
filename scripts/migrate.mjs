#!/usr/bin/env node
/**
 * Apply supabase/migrations/*.sql using psql when SUPABASE_DB_URL is set.
 * If you use the Supabase CLI instead:
 *   supabase db push --remote=<project-ref> --yes
 */
import { existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl) {
  console.error(
    "SUPABASE_DB_URL is not set. Either add it to .env, paste supabase/migrations/0001_init.sql into the Supabase SQL editor, or run:\n  supabase db push --remote=<project-ref> --yes",
  );
  process.exit(1);
}

const dir = join(process.cwd(), "supabase", "migrations");
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

for (const file of files) {
  const path = join(dir, file);
  console.log(`Applying ${file}…`);
  const result = spawnSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-f", path], {
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log("Migrations applied.");
