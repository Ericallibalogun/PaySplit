// KYC service: records each attempt (last 4 digits only), approves the user after a
// selfie match, then opens their Paystack dedicated virtual account.
import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { kycChecks, users, virtualAccounts } from "@/server/db/schema";
import { notify } from "@/server/notifications/notify";
import { createCustomer, createDedicatedAccount } from "@/server/payments/paystack/dedicated-accounts";
import { KycProviderError, kycProvider, maskPhone, type IdMethod } from "./provider";

async function provider() {
  const p = await kycProvider();
  if (!p) throw new KycProviderError("no KYC provider configured", 503, null);
  return p;
}

const last4 = (v: string) => v.slice(-4);

/** Loose name check: at least one of the user's names appears in the ID record. */
export function namesMatch(user: { firstName: string; lastName: string }, id: { firstName: string; lastName: string }) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const idNames = new Set([norm(id.firstName), norm(id.lastName)].filter(Boolean));
  return [norm(user.firstName), norm(user.lastName)].some((n) => n && idNames.has(n));
}

export async function startIdCheck(db: Db, userId: string, method: IdMethod, value: string) {
  const rec = await (await provider()).lookupId(method, value);
  await db.insert(kycChecks).values({ userId, method, idLast4: last4(value), status: "pending", result: { stage: "lookup", found: true } });
  await db.update(users).set({ kycStatus: "pending", kycTier: 1 }).where(and(eq(users.id, userId), eq(users.kycStatus, "not_started")));
  return { maskedPhone: maskPhone(rec.phone) };
}

export type LivenessOutcome = { status: "approved" } | { status: "rejected"; reason: "no_match" | "name_mismatch" };

export async function completeLiveness(db: Db, userId: string, method: IdMethod, value: string, selfieBase64: string): Promise<LivenessOutcome> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new Error("user not found");
  const p = await provider();
  const r = await p.verifySelfie(method, value, selfieBase64);
  // Sandboxes return fixed test identities, so the name check only applies against a live provider.
  const nameOk = p.isSandbox() || namesMatch(user, r);
  const approved = r.match && nameOk;
  await db.insert(kycChecks).values({
    userId,
    method: "liveness",
    idLast4: last4(value),
    status: approved ? "approved" : "rejected",
    result: { stage: "selfie", provider: p.name, idMethod: method, match: r.match, confidence: r.confidence, nameOk },
  });
  if (!approved) return { status: "rejected", reason: r.match ? "name_mismatch" : "no_match" };

  await db.update(users).set({ kycStatus: "approved", kycTier: 2 }).where(eq(users.id, userId));
  await notify(db, { userId, kind: "kyc", title: "Identity verified", body: "Your identity is verified. Your salary account is ready and beneficiary payouts are unlocked.", href: "/dashboard" });
  return { status: "approved" };
}

/** Records an international document for manual review. KYC stays pending. */
export async function submitIdDocument(db: Db, userId: string, kind: "passport" | "drivers_license") {
  await db.insert(kycChecks).values({ userId, method: kind, status: "pending", result: { stage: "document", review: "manual" } });
  await db.update(users).set({ kycStatus: "pending", kycTier: 1 }).where(and(eq(users.id, userId), eq(users.kycStatus, "not_started")));
}

/** Opens the user's Paystack DVA once. Safe to call again: returns the existing one. */
export async function provisionVirtualAccount(db: Db, userId: string) {
  const existing = await db.query.virtualAccounts.findFirst({ where: eq(virtualAccounts.userId, userId) });
  if (existing) return existing;
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user || user.kycStatus !== "approved") throw new Error("KYC must be approved before opening an account");
  const customer = await createCustomer({ email: user.email, firstName: user.firstName, lastName: user.lastName, phone: user.phone });
  const dva = await createDedicatedAccount(customer.customer_code);
  const [row] = await db
    .insert(virtualAccounts)
    .values({
      userId,
      customerCode: customer.customer_code,
      providerAccountId: String(dva.id),
      bankName: dva.bank.name,
      accountNumber: dva.account_number,
      accountName: dva.account_name,
    })
    .onConflictDoNothing()
    .returning();
  return row ?? (await db.query.virtualAccounts.findFirst({ where: eq(virtualAccounts.userId, userId) }))!;
}

export async function latestKyc(db: Db, userId: string) {
  return db.query.kycChecks.findFirst({ where: eq(kycChecks.userId, userId), orderBy: desc(kycChecks.createdAt) });
}
