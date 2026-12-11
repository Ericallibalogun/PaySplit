import "server-only";
// Read-side data access for the UI. Every page reads through these functions so the backend
// can swap the mock fixtures for Supabase/Drizzle without touching components.
// Demo scenarios (?demo=empty|error|new) let us review empty / error / onboarding states.
import type {
  AppNotification,
  Beneficiary,
  DashboardSummary,
  Device,
  NotificationPrefs,
  SplitRule,
  Transaction,
  User,
  VirtualAccount,
  Wallet,
} from "@/lib/types";
import { toBps } from "@/lib/money";
import * as fx from "./mock/fixtures";
import { requireUserId } from "./auth/session";
import { isBackendConfigured } from "./auth/supabase";
import * as repo from "./repo";

/** Real data when Supabase + the database are configured; otherwise the mock fixtures (demo mode). */
const live = () => isBackendConfigured();

export type DemoScenario = "default" | "empty" | "error" | "new";

export function parseScenario(value: string | string[] | undefined): DemoScenario {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "empty" || v === "error" || v === "new" ? v : "default";
}

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

async function load<T>(scenario: DemoScenario, full: () => T, empty: () => T): Promise<T> {
  await delay();
  if (scenario === "error") throw new Error("We couldn't reach PaySplit right now. Please try again.");
  return scenario === "empty" || scenario === "new" ? empty() : full();
}

export async function getCurrentUser(scenario: DemoScenario = "default"): Promise<User> {
  if (live()) return repo.dbUser(await requireUserId());
  await delay(50);
  if (scenario === "new") {
    return {
      ...fx.user,
      kycStatus: "not_started",
      kycTier: 0,
      employer: null,
      monthlySalary: null,
      payday: null,
      setupProgress: { kyc: false, income: false, wallet: false, beneficiary: false, rule: false },
    };
  }
  if (scenario === "empty") {
    return { ...fx.user, setupProgress: { kyc: true, income: true, wallet: false, beneficiary: false, rule: false } };
  }
  return fx.user;
}

export async function getVirtualAccount(scenario: DemoScenario = "default"): Promise<VirtualAccount | null> {
  if (live()) return repo.dbVirtualAccount(await requireUserId());
  return load(scenario, () => fx.virtualAccount, () => (scenario === "new" ? null : { ...fx.virtualAccount, balance: 0 }));
}

export async function listWallets(scenario: DemoScenario = "default"): Promise<Wallet[]> {
  if (live()) return repo.dbWallets(await requireUserId());
  return load(scenario, () => fx.wallets, () => []);
}

export async function getWallet(id: string): Promise<Wallet | null> {
  if (live()) return isUuid(id) ? ((await repo.dbWallets(await requireUserId(), id))[0] ?? null) : null;
  await delay();
  return fx.wallets.find((w) => w.id === id) ?? null;
}

export async function listBeneficiaries(scenario: DemoScenario = "default"): Promise<Beneficiary[]> {
  if (live()) return repo.dbBeneficiaries(await requireUserId());
  return load(scenario, () => fx.beneficiaries, () => []);
}

export async function getBeneficiary(id: string): Promise<Beneficiary | null> {
  if (live()) return isUuid(id) ? ((await repo.dbBeneficiaries(await requireUserId(), id))[0] ?? null) : null;
  await delay();
  return fx.beneficiaries.find((b) => b.id === id) ?? null;
}

export async function listRules(scenario: DemoScenario = "default"): Promise<SplitRule[]> {
  if (live()) return repo.dbRules(await requireUserId());
  const rows = await load(scenario, () => fx.rules, () => []);
  return [...rows].sort((a, b) => a.priority - b.priority);
}

export async function getRule(id: string): Promise<SplitRule | null> {
  if (live()) return isUuid(id) ? ((await repo.dbRules(await requireUserId(), id))[0] ?? null) : null;
  await delay();
  return fx.rules.find((r) => r.id === id) ?? null;
}

export async function listTransactions(scenario: DemoScenario = "default"): Promise<Transaction[]> {
  if (live()) return repo.dbTransactions(await requireUserId());
  const rows = await load(scenario, () => fx.transactions, () => []);
  return [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  if (live()) return isUuid(id) ? ((await repo.dbTransactions(await requireUserId(), id))[0] ?? null) : null;
  await delay();
  return fx.transactions.find((t) => t.id === id) ?? null;
}

export async function listNotifications(scenario: DemoScenario = "default"): Promise<AppNotification[]> {
  if (live()) return repo.dbNotifications(await requireUserId());
  return load(scenario, () => fx.notifications, () => []);
}

export async function getNotificationPrefs(): Promise<NotificationPrefs> {
  if (live()) return repo.dbNotificationPrefs(await requireUserId());
  await delay(50);
  return fx.notificationPrefs;
}

export async function listDevices(): Promise<Device[]> {
  await delay(50);
  return fx.devices;
}

export async function listBanks() {
  if (process.env.PAYSTACK_SECRET_KEY) {
    const { listBanks: paystackBanks } = await import("./payments/paystack/transfers");
    const banks = await paystackBanks().catch(() => null);
    if (banks?.length) return banks.filter((b) => b.active).map((b) => ({ code: b.code, name: b.name }));
  }
  return fx.banks;
}

/** Monthly amount a rule moves, given the salary baseline. */
export function ruleAmount(rule: SplitRule, salary: number): number {
  return rule.value.kind === "fixed" ? rule.value.amount : Math.floor((salary * rule.value.bps) / 10000);
}

export async function getDashboardSummary(scenario: DemoScenario = "default"): Promise<DashboardSummary> {
  if (live()) return repo.dbDashboard(await requireUserId());
  const [account, wallets, rules, user] = await Promise.all([
    getVirtualAccount(scenario),
    listWallets(scenario),
    listRules(scenario),
    getCurrentUser(scenario),
  ]);
  const salary = user.monthlySalary ?? 0;
  const active = rules.filter((r) => r.status === "active");
  const toWallets = active.filter((r) => r.destination.type === "wallet").reduce((s, r) => s + ruleAmount(r, salary), 0);
  const toBens = active.filter((r) => r.destination.type === "beneficiary").reduce((s, r) => s + ruleAmount(r, salary), 0);
  const allocated = toWallets + toBens;
  return {
    unallocated: account?.balance ?? 0,
    allocatedThisCycle: allocated,
    allocationBps: toBps(allocated, salary),
    totalInWallets: wallets.reduce((s, w) => s + w.balance, 0),
    nextSplitDate: active.length && user.payday ? "2026-12-25T06:00:00Z" : null,
    cashFlow: scenario === "default" ? fx.cashFlow : [],
    partition: { spend: Math.max(0, salary - allocated), wallets: toWallets, beneficiaries: toBens },
  };
}
