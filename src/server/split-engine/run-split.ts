// runSplit(userId, cycleKey): the one entry point for split runs, used by the pay-in webhook,
// the daily cron and the manual "Run split now" button.
//
// Safety:
// - The user's collection account row is locked (SELECT … FOR UPDATE) for the whole run, so two
//   triggers for the same user queue up instead of racing.
// - split_runs has a unique key on (user_id, cycle_key); a second run for a cycle returns
//   "already_run" and moves nothing, even if the lock were bypassed.
// - Wallet allocations are posted at once. Beneficiary allocations move money to
//   payouts_in_flight and create a payout row with a fixed reference; sending is a separate step.
// - The KYC gate is enforced here (beneficiary rules are skipped for unverified users), not only in the UI.
import { and, asc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { beneficiaries, journalEntries, payouts, splitAllocations, splitRules, splitRuns, users, wallets } from "@/server/db/schema";
import { balanceOf } from "@/server/ledger/balances";
import { ensureUserAccounts, lockCollection, postEntry, walletAccount, type Tx } from "@/server/ledger/post-entry";
import { notify } from "@/server/notifications/notify";
import { allocate, type EngineRule } from "./allocate";

export type RunTrigger = "pay_in" | "cron" | "manual";

export type RunSplitResult =
  | { status: "already_run"; runId: string }
  | { status: "nothing_to_do"; reason: string }
  | { status: "completed" | "partial"; runId: string; allocated: bigint; remainder: bigint; payoutIds: string[] };

/** Lagos month bounds for a cycle key like "2026-12" (Lagos is UTC+1 all year). */
export function cycleBounds(cycleKey: string): { start: Date; end: Date } {
  const [y, m] = cycleKey.split("-").map(Number) as [number, number];
  const start = new Date(Date.UTC(y, m - 1, 1, -1));
  const end = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1, -1));
  return { start, end };
}

/** Paystack transfer references: 16-50 chars of lowercase letters, digits, - and _. */
export function payoutReference(runId: string, index: number): string {
  return `ps_${runId.replace(/-/g, "")}_${index}`;
}

export async function runSplit(db: Db, input: { userId: string; cycleKey: string; trigger: RunTrigger; payInEntryId?: string }): Promise<RunSplitResult> {
  return db.transaction(async (tx) => {
    const collection = await lockCollection(tx, input.userId);

    const existing = await tx.query.splitRuns.findFirst({ where: and(eq(splitRuns.userId, input.userId), eq(splitRuns.cycleKey, input.cycleKey)), columns: { id: true } });
    if (existing) return { status: "already_run", runId: existing.id } as const;

    const user = await tx.query.users.findFirst({ where: eq(users.id, input.userId) });
    if (!user) throw new Error(`user ${input.userId} not found`);

    // Gross = salary received this cycle; percentages are computed from it.
    const { start, end } = cycleBounds(input.cycleKey);
    const [payIn] = await tx
      .select({ total: sql<string>`coalesce(sum(l.amount), 0)` })
      .from(journalEntries)
      .innerJoin(sql`journal_lines l`, sql`l.entry_id = ${journalEntries.id} and l.account_id = ${collection}`)
      .where(and(eq(journalEntries.userId, input.userId), eq(journalEntries.kind, "pay_in"), gte(journalEntries.createdAt, start), lt(journalEntries.createdAt, end)));
    const gross = BigInt(payIn?.total ?? 0);
    if (gross <= 0n) return { status: "nothing_to_do", reason: "No salary received this cycle yet" } as const;

    const available = await balanceOf(tx, collection);
    const rules = await loadActiveRules(tx, input.userId);
    if (!rules.length) return { status: "nothing_to_do", reason: "No active split rules" } as const;

    const result = allocate({ gross, available: available > 0n ? available : 0n, rules: rules.map((r) => r.engine), kycVerified: user.kycStatus === "approved" });
    const allocatedAll = result.allocations.every((a) => a.outcome === "allocated");

    const [run] = await tx
      .insert(splitRuns)
      .values({
        userId: input.userId,
        cycleKey: input.cycleKey,
        trigger: input.trigger,
        payInEntryId: input.payInEntryId,
        gross,
        allocated: result.allocated,
        remainder: result.remainder,
        status: allocatedAll ? "completed" : "partial",
      })
      .returning({ id: splitRuns.id });
    const runId = run!.id;

    const { inFlight } = await ensureUserAccounts(tx, input.userId);
    const payoutIds: string[] = [];
    let index = 0;
    for (const a of result.allocations) {
      index++;
      await tx.insert(splitAllocations).values({ runId, ruleId: a.rule.id, ruleName: a.rule.name, amount: a.amount, outcome: a.outcome });
      if (a.outcome !== "allocated") continue;
      const meta = rules.find((r) => r.engine.id === a.rule.id)!;
      if (a.rule.destination.type === "wallet") {
        const walletAcc = await walletAccount(tx, input.userId, a.rule.destination.walletId);
        await postEntry(tx, {
          userId: input.userId,
          kind: "allocation",
          reference: `alloc_${runId}_${index}`,
          description: `Split to ${meta.destinationName}`,
          splitRunId: runId,
          meta: { ruleId: a.rule.id, ruleName: a.rule.name, walletId: a.rule.destination.walletId, destinationName: meta.destinationName },
          lines: [
            { accountId: collection, amount: -a.amount },
            { accountId: walletAcc, amount: a.amount },
          ],
        });
      } else {
        const reference = payoutReference(runId, index);
        const [p] = await tx
          .insert(payouts)
          .values({ userId: input.userId, runId, beneficiaryId: a.rule.destination.beneficiaryId, amount: a.amount, reference })
          .returning({ id: payouts.id });
        payoutIds.push(p!.id);
        await postEntry(tx, {
          userId: input.userId,
          kind: "payout",
          reference: `payout_${reference}`,
          description: `Transfer to ${meta.destinationName}`,
          splitRunId: runId,
          payoutId: p!.id,
          meta: { ruleId: a.rule.id, ruleName: a.rule.name, beneficiaryId: a.rule.destination.beneficiaryId, destinationName: meta.destinationName },
          lines: [
            { accountId: collection, amount: -a.amount },
            { accountId: inFlight, amount: a.amount },
          ],
        });
      }
    }

    const skipped = result.allocations.filter((a) => a.outcome !== "allocated");
    await notify(tx, {
      userId: input.userId,
      kind: "split",
      title: skipped.length ? "Split ran with skipped rules" : "Your salary was split",
      body: skipped.length
        ? `${result.allocations.length - skipped.length} of ${result.allocations.length} rules ran. ${skipped.map((s) => `${s.rule.name} (${s.outcome === "skipped_kyc" ? "verify your identity" : "not enough balance"})`).join(", ")} skipped.`
        : `${result.allocations.length} rules ran. The rest stays in your spend balance.`,
      href: "/transactions",
    });

    return { status: allocatedAll ? "completed" : "partial", runId, allocated: result.allocated, remainder: result.remainder, payoutIds } as const;
  });
}

async function loadActiveRules(tx: Tx, userId: string) {
  const rows = await tx
    .select({ rule: splitRules, walletName: wallets.name, beneficiaryName: sql<string | null>`coalesce(${beneficiaries.nickname}, ${beneficiaries.name})` })
    .from(splitRules)
    .leftJoin(wallets, and(eq(wallets.id, splitRules.walletId), isNull(wallets.archivedAt)))
    .leftJoin(beneficiaries, and(eq(beneficiaries.id, splitRules.beneficiaryId), isNull(beneficiaries.archivedAt)))
    .where(and(eq(splitRules.userId, userId), eq(splitRules.status, "active"), isNull(splitRules.deletedAt)))
    .orderBy(asc(splitRules.priority), asc(splitRules.createdAt));
  return rows
    .filter((r) => (r.rule.destinationType === "wallet" ? r.walletName !== null : r.beneficiaryName !== null))
    .map((r) => ({
      destinationName: (r.walletName ?? r.beneficiaryName)!,
      engine: {
        id: r.rule.id,
        name: r.rule.name,
        priority: r.rule.priority,
        createdAt: r.rule.createdAt,
        value: r.rule.valueKind === "fixed" ? { kind: "fixed" as const, amount: r.rule.amount! } : { kind: "percentage" as const, bps: r.rule.bps! },
        destination: r.rule.destinationType === "wallet" ? { type: "wallet" as const, walletId: r.rule.walletId! } : { type: "beneficiary" as const, beneficiaryId: r.rule.beneficiaryId! },
      } satisfies EngineRule,
    }));
}
