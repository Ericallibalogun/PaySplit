"use server";

// Beneficiary mutations. Live mode: Paystack account-name lookup + transfer recipient, then Postgres.
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured } from "@/server/auth/supabase";
import { isPaystackTestMode } from "@/lib/env";
import { getDb } from "@/server/db/client";
import { beneficiaries, splitRules } from "@/server/db/schema";
import { beneficiarySchema, type BeneficiaryInput } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));
const demoNames = ["ALL DABBS", "FOLASADE ADEYEMI", "CHINEDU OKAFOR", "AMINA BELLO", "IFEOMA NWOSU"];
const livePayments = () => isBackendConfigured() && Boolean(process.env.PAYSTACK_SECRET_KEY);
const demoName = (accountNumber: string) => demoNames[Number(accountNumber.at(-1)) % demoNames.length]!;

// Paystack test keys can only resolve a few real accounts a day, so in test mode a failed
// lookup falls back to a sandbox name instead of blocking the flow. Live keys never do this.
async function lookupName(accountNumber: string, bankCode: string): Promise<string> {
  const { resolveAccount } = await import("@/server/payments/paystack/transfers");
  try {
    return (await resolveAccount(accountNumber, bankCode)).account_name;
  } catch (e) {
    console.warn("paystack resolve failed", (e as Error).message);
    if (isPaystackTestMode() && !accountNumber.startsWith("000")) return `${demoName(accountNumber)} (TEST)`;
    throw e;
  }
}

export async function resolveAccountName(input: { bankCode: string; accountNumber: string }): Promise<FormState<{ accountName: string }>> {
  if (!/^\d{10}$/.test(input.accountNumber) || !input.bankCode) return { status: "error", message: "Enter a 10-digit account number and choose a bank" };
  if (!livePayments()) {
    await wait(700);
    if (input.accountNumber.startsWith("000")) return { status: "error", message: "We couldn't find this account. Check the number and bank." };
    return { status: "success", data: { accountName: demoName(input.accountNumber) } };
  }
  await requireUserId();
  try {
    return { status: "success", data: { accountName: await lookupName(input.accountNumber, input.bankCode) } };
  } catch {
    return { status: "error", message: "We couldn't find this account. Check the number and bank." };
  }
}

export async function saveBeneficiary(input: BeneficiaryInput & { id?: string }): Promise<FormState<{ id: string }>> {
  const parsed = beneficiarySchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success", data: { id: input.id ?? `ben_${Date.now()}` } };
  }
  const userId = await requireUserId();
  const db = getDb();
  const d = parsed.data;

  // Re-resolve on the server: the account name shown to the user is never trusted from the client.
  let accountName = d.accountName;
  let recipientCode: string | null = null;
  let bankName = d.bankCode;
  if (livePayments()) {
    const { createRecipient, listBanks } = await import("@/server/payments/paystack/transfers");
    try {
      accountName = await lookupName(d.accountNumber, d.bankCode);
      try {
        recipientCode = await createRecipient({ name: accountName, accountNumber: d.accountNumber, bankCode: d.bankCode });
      } catch (e) {
        // Paystack test keys also validate the account here and hit the same daily limit. In test
        // mode save the beneficiary without a recipient; payouts to it are simulated (see payouts.ts).
        if (!isPaystackTestMode()) throw e;
        console.warn("paystack recipient failed (test mode, continuing)", (e as Error).message);
      }
      bankName = (await listBanks()).find((b) => b.code === d.bankCode)?.name ?? d.bankCode;
    } catch (e) {
      console.warn("beneficiary save failed", (e as Error).message);
      return { status: "error", fieldErrors: { accountName: "We couldn't confirm this account with the bank. Try again." } };
    }
  }
  const values = { name: accountName, bankCode: d.bankCode, bankName, accountNumber: d.accountNumber, category: d.category, narration: d.narration || null, ...(recipientCode ? { recipientCode } : {}) };
  try {
    if (input.id) {
      const [row] = await db.update(beneficiaries).set(values).where(and(eq(beneficiaries.id, input.id), eq(beneficiaries.userId, userId), isNull(beneficiaries.archivedAt))).returning({ id: beneficiaries.id });
      if (!row) return { status: "error", message: "Beneficiary not found" };
      revalidatePath("/destination");
      return { status: "success", data: { id: row.id } };
    }
    const [row] = await db.insert(beneficiaries).values({ ...values, userId }).returning({ id: beneficiaries.id });
    revalidatePath("/destination");
    return { status: "success", data: { id: row!.id } };
  } catch {
    return { status: "error", fieldErrors: { accountNumber: "You already have this account as a beneficiary." } };
  }
}

export async function deleteBeneficiary(id: string): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait();
    return id ? { status: "success" } : { status: "error", message: "Beneficiary not found" };
  }
  const userId = await requireUserId();
  const db = getDb();
  const done = await db.transaction(async (tx) => {
    const [row] = await tx.update(beneficiaries).set({ archivedAt: new Date() }).where(and(eq(beneficiaries.id, id), eq(beneficiaries.userId, userId), isNull(beneficiaries.archivedAt))).returning({ id: beneficiaries.id });
    if (!row) return false;
    // Rules that pay this beneficiary are paused, as the confirm dialog says.
    await tx.update(splitRules).set({ status: "paused", updatedAt: new Date() }).where(and(eq(splitRules.beneficiaryId, id), eq(splitRules.userId, userId)));
    return true;
  });
  revalidatePath("/destination");
  return done ? { status: "success" } : { status: "error", message: "Beneficiary not found" };
}
