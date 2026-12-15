import { isPaystackTestMode } from "@/lib/env";
import "server-only";
// Database-backed reads for the signed-in user, returning the same view models as the mock fixtures.
// Every query is scoped to `userId`; nothing here trusts an id from the client without that scope.
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { userBalances } from "@/server/ledger/balances";
import { cycleKeyFor } from "@/server/split-engine/allocate";
import { categoryLabel } from "@/lib/options";
import type {
  AppNotification,
  Beneficiary,
  CashFlowPoint,
  DashboardSummary,
  NotificationPrefs,
  SplitRule,
  Transaction,
  User,
  VirtualAccount,
  Wallet,
} from "@/lib/types";

const n = (v: bigint | null | undefined) => (v == null ? null : Number(v));
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

const defaultPrefs: NotificationPrefs = {
  push: { salaryReceived: true, splitCompleted: true, splitFailed: true, security: true },
  sms: { salaryReceived: false, splitCompleted: false, splitFailed: true, security: true },
  email: { salaryReceived: true, splitCompleted: true, splitFailed: true, security: true },
};

export async function dbUser(userId: string): Promise<User> {
  const db = getDb();
  const u = await db.query.users.findFirst({ where: eq(s.users.id, userId) });
  if (!u) throw new Error("Account not found");
  const [walletCount, benCount, ruleCount, va] = await Promise.all([
    db.$count(s.wallets, and(eq(s.wallets.userId, userId), isNull(s.wallets.archivedAt))),
    db.$count(s.beneficiaries, and(eq(s.beneficiaries.userId, userId), isNull(s.beneficiaries.archivedAt))),
    db.$count(s.splitRules, and(eq(s.splitRules.userId, userId), isNull(s.splitRules.deletedAt))),
    db.query.virtualAccounts.findFirst({ where: eq(s.virtualAccounts.userId, userId), columns: { id: true } }),
  ]);
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone,
    employer: u.employer,
    monthlySalary: n(u.monthlySalary),
    payday: u.payday,
    kycStatus: u.kycStatus,
    kycTier: u.kycTier as 0 | 1 | 2,
    setupProgress: {
      kyc: u.kycStatus === "approved" && Boolean(va),
      income: Boolean(u.monthlySalary && u.payday),
      wallet: walletCount > 0,
      beneficiary: benCount > 0,
      rule: ruleCount > 0,
    },
  };
}

export async function dbNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  const u = await getDb().query.users.findFirst({ where: eq(s.users.id, userId), columns: { notificationPrefs: true } });
  return (u?.notificationPrefs as NotificationPrefs | null) ?? defaultPrefs;
}

export async function dbVirtualAccount(userId: string): Promise<VirtualAccount | null> {
  const db = getDb();
  const va = await db.query.virtualAccounts.findFirst({ where: eq(s.virtualAccounts.userId, userId) });
  if (!va) return null;
  const b = await userBalances(db, userId);
  const testMode = isPaystackTestMode();
  const user = testMode ? await db.query.users.findFirst({ where: eq(s.users.id, userId), columns: { monthlySalary: true } }) : undefined;
  return {
    bankName: va.bankName,
    accountNumber: va.accountNumber,
    accountName: va.accountName,
    balance: Number(b.collection),
    testFunding: testMode ? { simulated: va.provider === "paystack_checkout", suggestedAmount: Number(user?.monthlySalary ?? 65_000_000n) } : undefined,
  };
}

export async function dbWallets(userId: string, id?: string): Promise<Wallet[]> {
  const db = getDb();
  const rows = await db
    .select({ w: s.wallets, ruleId: sql<string | null>`(select r.id from split_rules r where r.wallet_id = ${s.wallets.id} and r.deleted_at is null order by r.priority limit 1)` })
    .from(s.wallets)
    .where(and(eq(s.wallets.userId, userId), isNull(s.wallets.archivedAt), id ? eq(s.wallets.id, id) : undefined))
    .orderBy(asc(s.wallets.createdAt));
  const b = await userBalances(db, userId);
  return rows.map(({ w, ruleId }) => ({
    id: w.id,
    name: w.name,
    category: w.category as Wallet["category"],
    color: w.color,
    balance: Number(b.wallets.get(w.id) ?? 0n),
    target: n(w.target),
    ruleId,
    createdAt: w.createdAt.toISOString(),
  }));
}

export async function dbBeneficiaries(userId: string, id?: string): Promise<Beneficiary[]> {
  const db = getDb();
  const rows = await db
    .select({
      b: s.beneficiaries,
      ruleId: sql<string | null>`(select r.id from split_rules r where r.beneficiary_id = ${s.beneficiaries.id} and r.deleted_at is null order by r.priority limit 1)`,
      totalSent: sql<string>`coalesce((select sum(p.amount) from payouts p where p.beneficiary_id = ${s.beneficiaries.id} and p.status = 'success'), 0)`,
    })
    .from(s.beneficiaries)
    .where(and(eq(s.beneficiaries.userId, userId), isNull(s.beneficiaries.archivedAt), id ? eq(s.beneficiaries.id, id) : undefined))
    .orderBy(asc(s.beneficiaries.createdAt));
  const user = await db.query.users.findFirst({ where: eq(s.users.id, userId), columns: { payday: true } });
  return rows.map(({ b, ruleId, totalSent }) => ({
    id: b.id,
    name: b.name,
    nickname: b.nickname,
    bankCode: b.bankCode,
    bankName: b.bankName,
    accountNumber: b.accountNumber,
    category: b.category as Beneficiary["category"],
    narration: b.narration,
    ruleId,
    nextSplitDate: ruleId && user?.payday ? nextPayday(user.payday) : null,
    totalSent: Number(totalSent),
    createdAt: b.createdAt.toISOString(),
  }));
}

export function nextPayday(payday: number, from = new Date()): string {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  const clamp = (yy: number, mm: number) => Math.min(payday, new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate());
  let d = new Date(Date.UTC(y, m, clamp(y, m), 5)); // 06:00 Lagos
  if (d <= from) d = new Date(Date.UTC(y, m + 1, clamp(y, m + 1), 5));
  return d.toISOString();
}

export async function dbRules(userId: string, id?: string): Promise<SplitRule[]> {
  const db = getDb();
  const rows = await db
    .select({ r: s.splitRules, walletName: s.wallets.name, benName: sql<string | null>`coalesce(${s.beneficiaries.nickname}, ${s.beneficiaries.name})` })
    .from(s.splitRules)
    .leftJoin(s.wallets, eq(s.wallets.id, s.splitRules.walletId))
    .leftJoin(s.beneficiaries, eq(s.beneficiaries.id, s.splitRules.beneficiaryId))
    .where(and(eq(s.splitRules.userId, userId), isNull(s.splitRules.deletedAt), id ? eq(s.splitRules.id, id) : undefined))
    .orderBy(asc(s.splitRules.priority), asc(s.splitRules.createdAt));
  const lastRun = await db.query.splitRuns.findFirst({ where: eq(s.splitRuns.userId, userId), orderBy: desc(s.splitRuns.createdAt), columns: { createdAt: true } });
  return rows.map(({ r, walletName, benName }) => ({
    id: r.id,
    name: r.name,
    priority: r.priority,
    status: r.status,
    value: r.valueKind === "fixed" ? { kind: "fixed", amount: Number(r.amount) } : { kind: "percentage", bps: r.bps! },
    destination: r.destinationType === "wallet" ? { type: "wallet", walletId: r.walletId! } : { type: "beneficiary", beneficiaryId: r.beneficiaryId! },
    destinationName: (walletName ?? benName) || "Removed destination",
    condition: null,
    lastRunAt: iso(lastRun?.createdAt),
    createdAt: r.createdAt.toISOString(),
  }));
}

/** User-facing history built from journal entries (internal settlement entries are folded into payout status). */
export async function dbTransactions(userId: string, id?: string): Promise<Transaction[]> {
  const db = getDb();
  const rows = await db
    .select({
      e: s.journalEntries,
      amount: sql<string>`(select coalesce(sum(l.amount), 0) from journal_lines l where l.entry_id = ${s.journalEntries.id} and l.amount > 0)`,
      payoutStatus: s.payouts.status,
      payoutRef: s.payouts.reference,
      payoutError: s.payouts.lastError,
    })
    .from(s.journalEntries)
    .leftJoin(s.payouts, eq(s.payouts.id, s.journalEntries.payoutId))
    .where(
      and(
        eq(s.journalEntries.userId, userId),
        inArray(s.journalEntries.kind, ["pay_in", "allocation", "payout", "wallet_move", "fee"]),
        id ? eq(s.journalEntries.id, id) : undefined,
      ),
    )
    .orderBy(desc(s.journalEntries.createdAt))
    .limit(500);

  const [walletRows, benRows] = await Promise.all([
    db.select({ id: s.wallets.id, category: s.wallets.category }).from(s.wallets).where(eq(s.wallets.userId, userId)),
    db.select({ id: s.beneficiaries.id, category: s.beneficiaries.category, bank: s.beneficiaries.bankName, name: s.beneficiaries.name }).from(s.beneficiaries).where(eq(s.beneficiaries.userId, userId)),
  ]);
  const walletCat = new Map(walletRows.map((w) => [w.id, w.category]));
  const ben = new Map(benRows.map((b) => [b.id, b]));

  return rows.map(({ e, amount, payoutStatus, payoutRef, payoutError }) => {
    const meta = (e.meta ?? {}) as Record<string, string | null | undefined>;
    const base = { id: e.id, reference: payoutRef ?? e.reference, amount: Number(amount), description: e.description, ruleName: meta.ruleName ?? null, createdAt: e.createdAt.toISOString() };
    switch (e.kind) {
      case "pay_in":
        return { ...base, kind: "salary", direction: "credit", status: "successful", counterparty: meta.sender ?? "Bank transfer", category: "Salary", destinationId: null };
      case "allocation":
        return { ...base, kind: "wallet_allocation", direction: "debit", status: "successful", counterparty: meta.destinationName ?? "Wallet", category: categoryLabel(walletCat.get(meta.walletId ?? "") ?? "other"), destinationId: meta.walletId ?? null };
      case "wallet_move":
        return { ...base, kind: "wallet_move", direction: "credit", status: "successful", counterparty: meta.destinationName ?? "Wallet", category: categoryLabel(walletCat.get(meta.walletId ?? "") ?? "other"), destinationId: meta.walletId ?? null };
      case "payout": {
        const b = ben.get(meta.beneficiaryId ?? "");
        const status = payoutStatus === "success" ? "successful" : payoutStatus === "failed" || payoutStatus === "reversed" ? "failed" : "pending";
        return {
          ...base,
          kind: "transfer",
          direction: "debit",
          status,
          counterparty: b ? `${b.name} · ${b.bank}` : meta.destinationName ?? "Beneficiary",
          category: categoryLabel(b?.category ?? "other"),
          destinationId: meta.beneficiaryId ?? null,
          ...(status === "failed" ? { failureReason: payoutError ?? (payoutStatus === "reversed" ? "The bank reversed this transfer. The money is back in your spend balance." : "The transfer failed. The money is back in your spend balance.") } : {}),
        };
      }
      default:
        return { ...base, kind: "fee", direction: "debit", status: "successful", counterparty: "PaySplit", category: "Fees", destinationId: null };
    }
  }) as Transaction[];
}

export async function dbNotifications(userId: string): Promise<AppNotification[]> {
  const rows = await getDb().select().from(s.notifications).where(eq(s.notifications.userId, userId)).orderBy(desc(s.notifications.createdAt)).limit(100);
  return rows.map((r) => ({ id: r.id, kind: r.kind as AppNotification["kind"], title: r.title, body: r.body, read: Boolean(r.readAt), createdAt: r.createdAt.toISOString(), href: r.href ?? undefined }));
}

/** Dashboard numbers from the ledger, plus the last six months of split outflows. */
export async function dbDashboard(userId: string): Promise<DashboardSummary> {
  const db = getDb();
  const [user, b, rules] = await Promise.all([dbUser(userId), userBalances(db, userId), dbRules(userId)]);
  const salary = user.monthlySalary ?? 0;
  const amountOf = (r: SplitRule) => (r.value.kind === "fixed" ? r.value.amount : Math.floor((salary * r.value.bps) / 10000));
  const active = rules.filter((r) => r.status === "active");
  const toWallets = active.filter((r) => r.destination.type === "wallet").reduce((t, r) => t + amountOf(r), 0);
  const toBens = active.filter((r) => r.destination.type === "beneficiary").reduce((t, r) => t + amountOf(r), 0);
  const run = await db.query.splitRuns.findFirst({ where: and(eq(s.splitRuns.userId, userId), eq(s.splitRuns.cycleKey, cycleKeyFor(new Date()))) });

  const flows = await db.execute<{ month: string; kind: string; total: string }>(sql`
    select to_char(e.created_at at time zone 'Africa/Lagos', 'YYYY-MM') as month, e.kind, sum(l.amount) as total
    from journal_entries e join journal_lines l on l.entry_id = e.id and l.amount > 0
    where e.user_id = ${userId} and e.kind in ('allocation', 'payout') and e.created_at > now() - interval '6 months'
    group by 1, 2 order by 1`);
  const byMonth = new Map<string, CashFlowPoint>();
  for (const f of flows) {
    const label = new Intl.DateTimeFormat("en-NG", { month: "short", timeZone: "UTC" }).format(new Date(`${f.month}-15T00:00:00Z`));
    const p = byMonth.get(f.month) ?? { month: label, wallets: 0, beneficiaries: 0 };
    if (f.kind === "allocation") p.wallets += Number(f.total);
    else p.beneficiaries += Number(f.total);
    byMonth.set(f.month, p);
  }
  const allocated = run ? Number(run.allocated) : toWallets + toBens;
  return {
    unallocated: Number(b.collection),
    allocatedThisCycle: allocated,
    allocationBps: salary ? Math.floor((allocated * 10000) / salary) : 0,
    totalInWallets: [...b.wallets.values()].reduce((t, v) => t + Number(v), 0),
    nextSplitDate: active.length && user.payday ? nextPayday(user.payday) : null,
    cashFlow: [...byMonth.values()],
    partition: { spend: Math.max(0, salary - toWallets - toBens), wallets: toWallets, beneficiaries: toBens },
  };
}
