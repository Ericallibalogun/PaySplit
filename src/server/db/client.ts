// Drizzle client over postgres.js (Supabase Postgres in production). Server-only.
import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>;

export function createDb(url: string) {
  // prepare: false keeps it compatible with Supabase's transaction pooler (port 6543).
  const client = postgres(url, { prepare: false, max: 5 });
  return drizzle(client, { schema });
}

const globalForDb = globalThis as unknown as { db?: Db };

/** Lazily created so builds and pages that never touch the DB don't need DATABASE_URL. */
export function getDb(): Db {
  if (!globalForDb.db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalForDb.db = createDb(url);
  }
  return globalForDb.db;
}
