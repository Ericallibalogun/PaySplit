// Balances are never stored: they are the sum of an account's journal lines.
import { eq, inArray, sql } from "drizzle-orm";
import { journalLines, ledgerAccounts } from "@/server/db/schema";
import type { Executor } from "./post-entry";

export async function balanceOf(ex: Executor, accountId: string): Promise<bigint> {
  const [row] = await ex.select({ total: sql<string>`coalesce(sum(${journalLines.amount}), 0)` }).from(journalLines).where(eq(journalLines.accountId, accountId));
  return BigInt(row?.total ?? 0);
}

/** All of a user's balances: collection (spend), in-flight payouts, and each wallet. */
export async function userBalances(ex: Executor, userId: string) {
  const rows = await ex
    .select({ kind: ledgerAccounts.kind, walletId: ledgerAccounts.walletId, total: sql<string>`coalesce(sum(${journalLines.amount}), 0)` })
    .from(ledgerAccounts)
    .leftJoin(journalLines, eq(journalLines.accountId, ledgerAccounts.id))
    .where(eq(ledgerAccounts.userId, userId))
    .groupBy(ledgerAccounts.id);
  const wallets = new Map<string, bigint>();
  let collection = 0n;
  let inFlight = 0n;
  for (const r of rows) {
    const v = BigInt(r.total);
    if (r.kind === "collection") collection = v;
    else if (r.kind === "payouts_in_flight") inFlight = v;
    else if (r.kind === "wallet" && r.walletId) wallets.set(r.walletId, v);
  }
  return { collection, inFlight, wallets };
}

export async function walletBalances(ex: Executor, walletIds: string[]): Promise<Map<string, bigint>> {
  if (!walletIds.length) return new Map();
  const rows = await ex
    .select({ walletId: ledgerAccounts.walletId, total: sql<string>`coalesce(sum(${journalLines.amount}), 0)` })
    .from(ledgerAccounts)
    .leftJoin(journalLines, eq(journalLines.accountId, ledgerAccounts.id))
    .where(inArray(ledgerAccounts.walletId, walletIds))
    .groupBy(ledgerAccounts.id);
  return new Map(rows.map((r) => [r.walletId!, BigInt(r.total)]));
}
