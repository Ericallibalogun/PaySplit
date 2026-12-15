"use server";

// Test-mode salary funding through Paystack Checkout. Only available with a sk_test_ key.
import { isPaystackTestMode } from "@/lib/env";
import { and, eq } from "drizzle-orm";
import type { FormState } from "@/lib/form";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { payouts, users, virtualAccounts } from "@/server/db/schema";
import { initializeTestSalaryPayment } from "@/server/payments/paystack/checkout";

const MIN = 100_00; // ₦100
const MAX = 50_000_000_00; // ₦50m

export async function startTestSalaryPayment(input: { amount: number }): Promise<FormState<{ url: string }>> {
  if (!isBackendConfigured() || !isPaystackTestMode()) {
    return { status: "error", message: "Test payments are only available in Paystack test mode." };
  }
  if (!Number.isInteger(input.amount) || input.amount < MIN || input.amount > MAX) {
    return { status: "error", fieldErrors: { amount: "Enter an amount between ₦100 and ₦50,000,000" } };
  }
  const userId = await requireUserId();
  const db = getDb();
  const [user, account] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { email: true } }),
    db.query.virtualAccounts.findFirst({ where: eq(virtualAccounts.userId, userId), columns: { id: true } }),
  ]);
  if (!user || !account) return { status: "error", message: "Verify your identity first to open your salary account." };
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  try {
    const r = await initializeTestSalaryPayment({ email: user.email, amount: BigInt(input.amount), userId, callbackUrl: `${appUrl}/dashboard?funded=1` });
    return { status: "success", data: { url: r.authorization_url } };
  } catch (e) {
    console.error("[payments] initialize failed", e instanceof Error ? e.message : e);
    return { status: "error", message: "Paystack couldn't start the payment. Try again shortly." };
  }
}

/**
 * Called when Paystack redirects back from test checkout (?reference=...). Verifies the charge with
 * Paystack and records the pay-in, so the split runs even if the webhook is slow or misconfigured.
 * Idempotent with the webhook: both record under the same Paystack reference.
 */
export async function confirmTestSalaryPayment(reference: string): Promise<void> {
  if (!isBackendConfigured() || !isPaystackTestMode() || !/^[\w.-]{6,100}$/.test(reference)) return;
  const userId = await requireUserId();
  const { paystack } = await import("@/server/payments/paystack/client");
  try {
    const tx = await paystack<{ status: string; amount: number; reference: string; metadata?: { purpose?: string; user_id?: string } | string }>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );
    const meta = typeof tx.metadata === "object" && tx.metadata ? tx.metadata : {};
    if (tx.status !== "success" || meta.purpose !== "paysplit_test_salary" || meta.user_id !== userId) return;
    const db = getDb();
    const { recordPayIn } = await import("@/server/payments/pay-in");
    const res = await recordPayIn(db, { userId, amount: BigInt(tx.amount), providerReference: tx.reference, sender: "Paystack test checkout" });
    if (!res.created) return;
    const [{ sendPayout }, { paystackTransfers }] = await Promise.all([import("@/server/payouts/payouts"), import("@/server/payments/paystack/transfers")]);
    const pending = await db.select({ id: payouts.id }).from(payouts).where(and(eq(payouts.userId, userId), eq(payouts.status, "pending")));
    await Promise.allSettled(pending.map((p) => sendPayout(db, paystackTransfers, p.id)));
  } catch (e) {
    console.error("[payments] confirm failed", e instanceof Error ? e.message : e);
  }
}
