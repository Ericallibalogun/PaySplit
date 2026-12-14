"use server";

// Split rule mutations + the manual "run split now" trigger.
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured, supabaseServer } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { beneficiaries, splitRules, users, wallets } from "@/server/db/schema";
import { ruleSchema, type RuleInput } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));

export async function saveRule(input: RuleInput & { id?: string; allocatedBpsExcludingThis?: number; salary?: number }): Promise<FormState<{ id: string }>> {
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const { valueKind, amount, bps, destinationType, destinationId, name, priority } = parsed.data;

  if (!isBackendConfigured()) {
    const salary = input.salary ?? 0;
    if (salary > 0) {
      const thisBps = valueKind === "percentage" ? bps! : Math.floor(((amount ?? 0) * 10000) / salary);
      if ((input.allocatedBpsExcludingThis ?? 0) + thisBps > 10000) return { status: "error", fieldErrors: { value: "This would allocate more than 100% of your salary. Lower the value or pause another rule." } };
    }
    await wait();
    return { status: "success", data: { id: input.id ?? `rul_${Date.now()}` } };
  }

  const userId = await requireUserId();
  const db = getDb();
  // The destination must belong to this user (never trust an id from the client).
  const owned =
    destinationType === "wallet"
      ? await db.query.wallets.findFirst({ where: and(eq(wallets.id, destinationId), eq(wallets.userId, userId), isNull(wallets.archivedAt)), columns: { id: true } })
      : await db.query.beneficiaries.findFirst({ where: and(eq(beneficiaries.id, destinationId), eq(beneficiaries.userId, userId), isNull(beneficiaries.archivedAt)), columns: { id: true } });
  if (!owned) return { status: "error", fieldErrors: { destinationId: "Choose one of your wallets or beneficiaries" } };

  // Server-side over-allocation check against the salary baseline (the engine also skips rules that don't fit).
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { monthlySalary: true } });
  const salary = user?.monthlySalary ?? 0n;
  if (salary > 0n) {
    const others = await db.query.splitRules.findMany({ where: and(eq(splitRules.userId, userId), eq(splitRules.status, "active"), isNull(splitRules.deletedAt)) });
    const amountOf = (k: string, a: bigint | null, b: number | null) => (k === "fixed" ? a! : (salary * BigInt(b!)) / 10000n);
    const total = others.filter((r) => r.id !== input.id).reduce((t, r) => t + amountOf(r.valueKind, r.amount, r.bps), 0n) + amountOf(valueKind, amount == null ? null : BigInt(amount), bps);
    if (total > salary) return { status: "error", fieldErrors: { value: "This would allocate more than 100% of your salary. Lower the value or pause another rule." } };
  }

  const values = {
    name,
    priority,
    valueKind,
    amount: valueKind === "fixed" ? BigInt(amount!) : null,
    bps: valueKind === "percentage" ? bps! : null,
    destinationType,
    walletId: destinationType === "wallet" ? destinationId : null,
    beneficiaryId: destinationType === "beneficiary" ? destinationId : null,
    updatedAt: new Date(),
  };
  let id = input.id;
  if (id) {
    const [row] = await db.update(splitRules).set(values).where(and(eq(splitRules.id, id), eq(splitRules.userId, userId), isNull(splitRules.deletedAt))).returning({ id: splitRules.id });
    if (!row) return { status: "error", message: "Rule not found" };
  } else {
    const [row] = await db.insert(splitRules).values({ ...values, userId }).returning({ id: splitRules.id });
    id = row!.id;
  }
  revalidatePath("/split-rules");
  return { status: "success", data: { id } };
}

export async function setRuleStatus(id: string, status: "active" | "paused"): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait(400);
    return id && status ? { status: "success" } : { status: "error", message: "Rule not found" };
  }
  const userId = await requireUserId();
  const [row] = await getDb().update(splitRules).set({ status, updatedAt: new Date() }).where(and(eq(splitRules.id, id), eq(splitRules.userId, userId), isNull(splitRules.deletedAt))).returning({ id: splitRules.id });
  revalidatePath("/split-rules");
  return row ? { status: "success" } : { status: "error", message: "Rule not found" };
}

export async function deleteRule(id: string): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait();
    return id ? { status: "success" } : { status: "error", message: "Rule not found" };
  }
  const userId = await requireUserId();
  const [row] = await getDb().update(splitRules).set({ deletedAt: new Date() }).where(and(eq(splitRules.id, id), eq(splitRules.userId, userId), isNull(splitRules.deletedAt))).returning({ id: splitRules.id });
  revalidatePath("/split-rules");
  return row ? { status: "success" } : { status: "error", message: "Rule not found" };
}

/** Manual trigger. Same runSplit as the webhook and cron, so it can't double-run a cycle. */
export async function runSplitNow(): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success", message: "Split completed (demo)" };
  }
  await requireUserId();
  // Splits and payouts run on the backend service (Railway); this app only asks for one.
  const backend = process.env.BACKEND_URL;
  const { data } = await (await supabaseServer()).auth.getSession();
  if (!backend || !data.session) return { status: "error", message: "The split service isn't reachable right now. Try again shortly." };
  let res: Response;
  try {
    res = await fetch(`${backend.replace(/\/$/, "")}/splits/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${data.session.access_token}` },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: "The split service isn't reachable right now. Try again shortly." };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: string; reason?: string };
  if (res.status === 409) return { status: "error", message: body.status === "already_run" ? "This month's salary has already been split." : (body.reason ?? "Nothing to split yet.") };
  if (!res.ok) return { status: "error", message: "The split didn't run. Try again shortly." };
  revalidatePath("/", "layout");
  return { status: "success", message: body.status === "partial" ? "Split ran, but some rules were skipped. See notifications." : "Split completed" };
}
