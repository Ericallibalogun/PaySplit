// Applies the Drizzle migrations in src/server/db/migrations. Run on every backend start (idempotent:
// applied migrations are tracked in drizzle.__drizzle_migrations), so a fresh Railway Postgres is ready
// as soon as the service boots.
import path from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "@/server/db/client";

export async function runMigrations(url: string) {
  const db = createDb(url);
  try {
    await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "src/server/db/migrations") });
  } finally {
    await (db.$client as unknown as { end: () => Promise<void> }).end();
  }
}
