// KYC service: records each attempt (last 4 digits only), approves the user after a
// selfie match, then opens their Paystack dedicated virtual account.
import { isPaystackTestMode } from "@/lib/env";
import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { kycChecks, users, virtualAccounts } from "@/server/db/schema";
import { notify } from "@/server/notifications/notify";
import { createHash } from "node:crypto";
import { PaystackError } from "@/server/payments/paystack/client";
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
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { firstName: true, lastName: true } });
  if (!user) throw new Error("user not found");
  const rec = await (await provider()).lookupId(method, value, user);
  await db.insert(kycChecks).values({ userId, method, idLast4: last4(value), status: "pending", result: { stage: "lookup", found: true } });
  await db.update(users).set({ kycStatus: "pending", kycTier: 1 }).where(and(eq(users.id, userId), eq(users.kycStatus, "not_started")));
  return { maskedPhone: maskPhone(rec.phone) };
}

export type LivenessOutcome = { status: "approved" } | { status: "rejected"; reason: "no_match" | "name_mismatch" };

export async function completeLiveness(db: Db, userId: string, method: IdMethod, value: string, selfieBase64: string): Promise<LivenessOutcome> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw new Error("user not found");
  const p = await provider();
  const r = await p.verifySelfie(method, value, selfieBase64, user);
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
  let values: typeof virtualAccounts.$inferInsert;
  try {
    const dva = await createDedicatedAccount(customer.customer_code);
    values = { userId, customerCode: customer.customer_code, providerAccountId: String(dva.id), bankName: dva.bank.name, accountNumber: dva.account_number, accountName: dva.account_name };
  } catch (e) {
    if (!dvaUnavailable(e)) throw e;
    // Paystack only enables Dedicated NUBAN per business on request. In test mode we still give the user an
    // account record tied to their Paystack customer; salary is then paid in through Paystack test
    // checkout, whose charge.success webhook carries the same customer code.
    values = {
      userId,
      customerCode: customer.customer_code,
      provider: "paystack_checkout",
      bankName: "Paystack Test (checkout)",
      accountNumber: simulatedAccountNumber(userId),
      accountName: `PAYSPLIT/${user.firstName} ${user.lastName}`.toUpperCase(),
    };
  }
  const [row] = await db.insert(virtualAccounts).values(values).onConflictDoNothing().returning();
  return row ?? (await db.query.virtualAccounts.findFirst({ where: eq(virtualAccounts.userId, userId) }))!;
}

export async function latestKyc(db: Db, userId: string) {
  return db.query.kycChecks.findFirst({ where: eq(kycChecks.userId, userId), orderBy: desc(kycChecks.createdAt) });
}

/** Dedicated NUBAN not enabled for this Paystack business (test mode only), or switched off on purpose. */
function dvaUnavailable(e: unknown) {
  if (process.env.PAYSTACK_DVA === "off") return true;
  const testKey = isPaystackTestMode();
  return testKey && e instanceof PaystackError && (e.status === 403 || e.status === 400) && /not available|dedicated nuban/i.test(e.message);
}

/** Stable 10-digit number for a test-mode account, prefixed 99 so it never looks like a real NUBAN. */
export function simulatedAccountNumber(userId: string) {
  const n = BigInt("0x" + createHash("sha256").update(userId).digest("hex").slice(0, 12)) % 100_000_000n;
  return "99" + n.toString().padStart(8, "0");
}
