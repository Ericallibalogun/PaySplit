// Paystack webhooks: verify the signature, store the raw event once, then dispatch.
// Handled: charge.success (DVA pay-in), dedicatedaccount.assign.success,
// transfer.success | transfer.failed | transfer.reversed.
import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { users, virtualAccounts, webhookEvents } from "@/server/db/schema";
import { recordPayIn } from "@/server/payments/pay-in";
import { applyTransferOutcome } from "@/server/payouts/payouts";

export function verifyPaystackSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

const eventSchema = z.object({ event: z.string(), data: z.record(z.string(), z.unknown()) });

const chargeSchema = z.object({
  id: z.union([z.number(), z.string()]),
  reference: z.string(),
  amount: z.number().int().positive(),
  status: z.string(),
  channel: z.string().optional(),
  customer: z.object({ customer_code: z.string().optional(), email: z.string().optional() }).partial().optional(),
  authorization: z
    .object({ receiver_bank_account_number: z.string().nullable().optional(), sender_name: z.string().nullable().optional() })
    .partial()
    .optional(),
});

const transferSchema = z.object({ reference: z.string(), status: z.string().optional(), reason: z.string().nullable().optional() });

const assignSchema = z.object({
  customer: z.object({ customer_code: z.string(), email: z.string().optional() }),
  dedicated_account: z.object({
    id: z.union([z.number(), z.string()]).optional(),
    account_name: z.string(),
    account_number: z.string(),
    bank: z.object({ name: z.string() }),
  }),
});

export type WebhookResult = { status: "duplicate" | "processed" | "ignored"; detail?: string };

/** Call only after verifyPaystackSignature passed. */
export async function handlePaystackEvent(db: Db, rawBody: string): Promise<WebhookResult> {
  const parsed = eventSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) return { status: "ignored", detail: "unrecognised payload" };
  const { event, data } = parsed.data;
  const key = `${event}:${String(data.id ?? data.reference ?? data.transfer_code ?? JSON.stringify(data).length)}`;

  const [stored] = await db
    .insert(webhookEvents)
    .values({ provider: "paystack", eventKey: key, eventType: event, payload: parsed.data })
    .onConflictDoNothing()
    .returning({ id: webhookEvents.id });
  // Seen before. Downstream handlers are idempotent too, so a replay changes nothing either way.
  if (!stored) return { status: "duplicate" };

  try {
    const result = await dispatch(db, event, data);
    await db.update(webhookEvents).set({ processedAt: new Date() }).where(eq(webhookEvents.id, stored.id));
    return result;
  } catch (e) {
    await db.update(webhookEvents).set({ error: e instanceof Error ? e.message : String(e) }).where(eq(webhookEvents.id, stored.id));
    throw e;
  }
}

async function dispatch(db: Db, event: string, data: Record<string, unknown>): Promise<WebhookResult> {
  if (event === "charge.success") {
    const c = chargeSchema.parse(data);
    if (c.status !== "success") return { status: "ignored", detail: "charge not successful" };
    const account =
      (c.authorization?.receiver_bank_account_number
        ? await db.query.virtualAccounts.findFirst({ where: eq(virtualAccounts.accountNumber, c.authorization.receiver_bank_account_number) })
        : undefined) ??
      (c.customer?.customer_code ? await db.query.virtualAccounts.findFirst({ where: eq(virtualAccounts.customerCode, c.customer.customer_code) }) : undefined);
    if (!account) return { status: "ignored", detail: "no PaySplit virtual account for this charge" };
    const viaCheckout = c.channel !== undefined && c.channel !== "dedicated_nuban";
    const sender = c.authorization?.sender_name ?? (viaCheckout ? "Paystack test checkout" : undefined);
    const res = await recordPayIn(db, { userId: account.userId, amount: BigInt(c.amount), providerReference: c.reference, sender });
    return { status: "processed", detail: res.split ? `pay-in recorded, split ${res.split.status}` : "pay-in recorded" };
  }

  if (event === "transfer.success" || event === "transfer.failed" || event === "transfer.reversed") {
    const t = transferSchema.parse(data);
    const outcome = event === "transfer.success" ? "success" : event === "transfer.failed" ? "failed" : "reversed";
    const r = await applyTransferOutcome(db, t.reference, outcome, { error: t.reason ?? undefined });
    return { status: r === "applied" ? "processed" : "ignored" };
  }

  if (event === "dedicatedaccount.assign.success") {
    const a = assignSchema.parse(data);
    const user = a.customer.email ? await db.query.users.findFirst({ where: eq(users.email, a.customer.email) }) : undefined;
    if (!user) return { status: "ignored", detail: "unknown customer" };
    await db
      .insert(virtualAccounts)
      .values({
        userId: user.id,
        customerCode: a.customer.customer_code,
        providerAccountId: a.dedicated_account.id?.toString(),
        bankName: a.dedicated_account.bank.name,
        accountNumber: a.dedicated_account.account_number,
        accountName: a.dedicated_account.account_name,
      })
      .onConflictDoNothing();
    return { status: "processed" };
  }

  return { status: "ignored", detail: `unhandled event ${event}` };
}
