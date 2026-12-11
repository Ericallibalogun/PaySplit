// Server-side identity for actions and data reads. Every query is scoped to this user id.
import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { ensureUserAccounts } from "@/server/ledger/post-entry";
import { getAuthUser } from "./supabase";

/** Creates the app's users row and ledger accounts for a verified auth user (idempotent). */
export async function ensureAppUser(auth: { id: string; email?: string | null; user_metadata?: Record<string, unknown> }) {
  const db = getDb();
  const meta = auth.user_metadata ?? {};
  await db
    .insert(users)
    .values({
      id: auth.id,
      email: auth.email ?? `${auth.id}@unknown.local`,
      firstName: String(meta.first_name ?? "").trim() || "PaySplit",
      lastName: String(meta.last_name ?? "").trim() || "User",
    })
    .onConflictDoNothing();
  await ensureUserAccounts(db, auth.id);
}

/** Returns the signed-in user's id, or redirects to sign-in. Use in actions and data loaders. */
export async function requireUserId(): Promise<string> {
  const auth = await getAuthUser();
  if (!auth) redirect("/sign-in");
  const db = getDb();
  const row = await db.query.users.findFirst({ where: eq(users.id, auth.id), columns: { id: true } });
  if (!row) await ensureAppUser(auth);
  return auth.id;
}
