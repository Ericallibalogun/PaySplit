// Double-entry ledger writes. Every entry's lines sum to zero (checked here and by a
// deferred DB trigger), and each entry has a unique reference so re-posting is a no-op.
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { journalEntries, journalLines, ledgerAccounts } from "@/server/db/schema";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Executor = Db | Tx;
export type EntryKind = (typeof journalEntries.$inferInsert)["kind"];

export type PostEntryInput = {
  userId: string | null;
  kind: EntryKind;
  reference: string;
  description: string;
  lines: { accountId: string; amount: bigint }[];
  splitRunId?: string;
  payoutId?: string;
  meta?: Record<string, unknown>;
};

/** Returns the entry id and whether it was created now (false = same reference already posted). */
export async function postEntry(tx: Tx, input: PostEntryInput): Promise<{ entryId: string; created: boolean }> {
  const lines = input.lines.filter((l) => l.amount !== 0n);
  if (lines.length < 2) throw new Error(`entry ${input.reference}: needs at least two non-zero lines`);
  const sum = lines.reduce((s, l) => s + l.amount, 0n);
  if (sum !== 0n) throw new Error(`entry ${input.reference}: lines sum to ${sum}, not 0`);

  const [row] = await tx
    .insert(journalEntries)
    .values({
      userId: input.userId,
      kind: input.kind,
      reference: input.reference,
      description: input.description,
      splitRunId: input.splitRunId,
      payoutId: input.payoutId,
      meta: input.meta,
    })
    .onConflictDoNothing({ target: journalEntries.reference })
    .returning({ id: journalEntries.id });
  if (!row) {
    const existing = await tx.query.journalEntries.findFirst({ where: eq(journalEntries.reference, input.reference), columns: { id: true } });
    return { entryId: existing!.id, created: false };
  }
  await tx.insert(journalLines).values(lines.map((l) => ({ entryId: row.id, accountId: l.accountId, amount: l.amount })));
  return { entryId: row.id, created: true };
}

export type UserAccounts = { collection: string; inFlight: string };

/** Creates the user's collection and payouts-in-flight accounts if missing. */
export async function ensureUserAccounts(ex: Executor, userId: string): Promise<UserAccounts> {
  await ex
    .insert(ledgerAccounts)
    .values([
      { userId, kind: "collection" },
      { userId, kind: "payouts_in_flight" },
    ])
    .onConflictDoNothing();
  const rows = await ex.select({ id: ledgerAccounts.id, kind: ledgerAccounts.kind }).from(ledgerAccounts).where(and(eq(ledgerAccounts.userId, userId), isNull(ledgerAccounts.walletId)));
  const collection = rows.find((r) => r.kind === "collection")?.id;
  const inFlight = rows.find((r) => r.kind === "payouts_in_flight")?.id;
  if (!collection || !inFlight) throw new Error(`ledger accounts missing for user ${userId}`);
  return { collection, inFlight };
}

/** Locks the user's collection account row until the transaction ends (serialises runs and moves). */
export async function lockCollection(tx: Tx, userId: string): Promise<string> {
  const { collection } = await ensureUserAccounts(tx, userId);
  await tx.execute(sql`select id from ledger_accounts where id = ${collection} for update`);
  return collection;
}

export async function walletAccount(ex: Executor, userId: string, walletId: string): Promise<string> {
  await ex.insert(ledgerAccounts).values({ userId, kind: "wallet", walletId }).onConflictDoNothing();
  const row = await ex.query.ledgerAccounts.findFirst({ where: eq(ledgerAccounts.walletId, walletId), columns: { id: true } });
  return row!.id;
}

export async function externalAccount(ex: Executor): Promise<string> {
  const row = await ex.query.ledgerAccounts.findFirst({ where: and(eq(ledgerAccounts.kind, "external"), isNull(ledgerAccounts.userId)), columns: { id: true } });
  if (!row) throw new Error("external ledger account missing (run migrations)");
  return row.id;
}
