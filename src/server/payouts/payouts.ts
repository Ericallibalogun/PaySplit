// Payout lifecycle: pending -> sending -> success | failed | reversed. States only move forward.
// Ledger effects:
//   run creates payout   collection -> payouts_in_flight   (in run-split.ts)
//   success              payouts_in_flight -> external
//   failed               payouts_in_flight -> collection   (money back to spend balance)
//   reversed after success  external -> collection
// Every transition posts with a reference derived from the payout reference, so a replayed
// webhook or a sweep that races a webhook cannot post twice.
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { isPaystackTestMode } from "@/lib/env";
import type { Db } from "@/server/db/client";
import { beneficiaries, payouts } from "@/server/db/schema";
import { ensureUserAccounts, externalAccount, postEntry } from "@/server/ledger/post-entry";
import { notify } from "@/server/notifications/notify";
import { formatNaira } from "@/lib/money";

export type TransferStatus = "success" | "failed" | "reversed" | "pending";

/** What the payout code needs from a payments provider (Paystack in production, a fake in tests). */
export interface TransferProvider {
  createTransfer(input: { reference: string; amount: bigint; recipientCode: string; reason: string }): Promise<{ status: TransferStatus; transferCode?: string }>;
  /** null = the provider has no transfer with this reference. */
  verifyTransfer(reference: string): Promise<{ status: TransferStatus; transferCode?: string } | null>;
}

/** Claims a pending payout and sends it. Safe to call twice: only one caller wins the claim. */
export async function sendPayout(db: Db, provider: TransferProvider, payoutId: string): Promise<TransferStatus | "skipped"> {
  const claimed = await db
    .update(payouts)
    .set({ status: "sending", attempts: sql`${payouts.attempts} + 1`, updatedAt: new Date() })
    .where(and(eq(payouts.id, payoutId), eq(payouts.status, "pending")))
    .returning();
  const p = claimed[0];
  if (!p) return "skipped";

  const ben = await db.query.beneficiaries.findFirst({ where: eq(beneficiaries.id, p.beneficiaryId) });
  if (ben && !ben.recipientCode && isPaystackTestMode()) {
    // Test mode only: Paystack's sandbox couldn't create a recipient (daily lookup limit), so simulate the transfer.
    await applyTransferOutcome(db, p.reference, "success");
    return "success";
  }
  if (!ben?.recipientCode) {
    await applyTransferOutcome(db, p.reference, "failed", { error: "Beneficiary has no transfer recipient" });
    return "failed";
  }
  try {
    const res = await provider.createTransfer({ reference: p.reference, amount: p.amount, recipientCode: ben.recipientCode, reason: ben.narration ?? "PaySplit transfer" });
    if (res.transferCode) await db.update(payouts).set({ transferCode: res.transferCode }).where(eq(payouts.id, p.id));
    if (res.status !== "pending") await applyTransferOutcome(db, p.reference, res.status);
    return res.status;
  } catch (e) {
    // The provider may or may not have created the transfer. Stay in "sending"; the sweep asks
    // the provider by reference and either applies the outcome or puts it back to pending.
    await db.update(payouts).set({ lastError: e instanceof Error ? e.message : String(e), updatedAt: new Date() }).where(eq(payouts.id, p.id));
    return "pending";
  }
}

const forward: Record<Exclude<TransferStatus, "pending">, string[]> = {
  success: ["pending", "sending"],
  failed: ["pending", "sending"],
  reversed: ["pending", "sending", "success"],
};

/** Applies a final provider outcome (from a webhook, a send response or the sweep). Idempotent. */
export async function applyTransferOutcome(db: Db, reference: string, outcome: Exclude<TransferStatus, "pending">, info: { error?: string } = {}): Promise<"applied" | "ignored"> {
  return db.transaction(async (tx) => {
    const [p] = await tx.execute<{ id: string; user_id: string; amount: string; status: string; beneficiary_id: string }>(
      sql`select id, user_id, amount, status, beneficiary_id from payouts where reference = ${reference} for update`,
    );
    if (!p || !forward[outcome].includes(p.status)) return "ignored";
    const amount = BigInt(p.amount);
    const { collection, inFlight } = await ensureUserAccounts(tx, p.user_id);
    const external = await externalAccount(tx);
    const ben = await tx.query.beneficiaries.findFirst({ where: eq(beneficiaries.id, p.beneficiary_id), columns: { name: true, nickname: true } });
    const who = ben?.nickname ?? ben?.name ?? "beneficiary";

    if (outcome === "success") {
      await postEntry(tx, { userId: p.user_id, kind: "payout_settled", reference: `settle_${reference}`, description: `Transfer to ${who} completed`, payoutId: p.id, lines: [{ accountId: inFlight, amount: -amount }, { accountId: external, amount }] });
    } else if (p.status === "success") {
      // Reversed after it had settled: the bank sent the money back.
      await postEntry(tx, { userId: p.user_id, kind: "payout_reversed", reference: `reverse_${reference}`, description: `Transfer to ${who} reversed`, payoutId: p.id, lines: [{ accountId: external, amount: -amount }, { accountId: collection, amount }] });
    } else {
      await postEntry(tx, { userId: p.user_id, kind: "payout_reversed", reference: `return_${reference}`, description: `Transfer to ${who} ${outcome}`, payoutId: p.id, lines: [{ accountId: inFlight, amount: -amount }, { accountId: collection, amount }] });
    }
    await tx.update(payouts).set({ status: outcome, lastError: info.error ?? null, updatedAt: new Date() }).where(eq(payouts.id, p.id));
    if (outcome !== "success") {
      await notify(tx, { userId: p.user_id, kind: "split", title: `Transfer to ${who} ${outcome}`, body: `${formatNaira(Number(amount))} is back in your spend balance.${info.error ? ` ${info.error}` : ""}`, href: "/transactions" });
    }
    return "applied";
  });
}

/**
 * Sweep (every 15 minutes): send pending payouts, and ask the provider about payouts stuck in
 * "sending" for more than `staleAfterMs`. Unknown to the provider -> back to pending for a retry
 * with the SAME reference, so a late-arriving original can't cause a double payment.
 */
export async function sweepPayouts(db: Db, provider: TransferProvider, opts: { staleAfterMs?: number; maxAttempts?: number; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const staleBefore = new Date(now.getTime() - (opts.staleAfterMs ?? 10 * 60_000));
  const maxAttempts = opts.maxAttempts ?? 5;
  const summary = { sent: 0, settled: 0, requeued: 0, failed: 0 };

  const stuck = await db.select().from(payouts).where(and(eq(payouts.status, "sending"), lt(payouts.updatedAt, staleBefore))).limit(100);
  for (const p of stuck) {
    const v = await provider.verifyTransfer(p.reference);
    if (v && v.status !== "pending") {
      if ((await applyTransferOutcome(db, p.reference, v.status)) === "applied") summary.settled++;
    } else if (!v) {
      if (p.attempts >= maxAttempts) {
        await applyTransferOutcome(db, p.reference, "failed", { error: "Gave up after repeated attempts" });
        summary.failed++;
      } else {
        await db.update(payouts).set({ status: "pending", updatedAt: now }).where(and(eq(payouts.id, p.id), eq(payouts.status, "sending")));
        summary.requeued++;
      }
    }
  }

  const pending = await db.select({ id: payouts.id }).from(payouts).where(inArray(payouts.status, ["pending"])).limit(100);
  for (const p of pending) {
    if ((await sendPayout(db, provider, p.id)) !== "skipped") summary.sent++;
  }
  return summary;
}
