"use server";

// Test-mode salary funding through Paystack Checkout. Only available with a sk_test_ key.
import { isPaystackTestMode } from "@/lib/env";
import { eq } from "drizzle-orm";
import type { FormState } from "@/lib/form";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { users, virtualAccounts } from "@/server/db/schema";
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
