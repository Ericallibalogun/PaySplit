// Paystack webhooks. Responds 200 quickly once the event is stored; 401 on a bad signature.
import { env } from "@/lib/env";
import { getDb } from "@/server/db/client";
import { handlePaystackEvent, verifyPaystackSignature } from "@/server/payments/paystack/webhook";
import { sendPayout } from "@/server/payouts/payouts";
import { paystackTransfers } from "@/server/payments/paystack/transfers";
import { payouts } from "@/server/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyPaystackSignature(raw, req.headers.get("x-paystack-signature"), env("PAYSTACK_SECRET_KEY"))) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }
  const db = getDb();
  try {
    const result = await handlePaystackEvent(db, raw);
    // Send any payouts a pay-in just created. Failures here are picked up by the sweep.
    const pending = await db.select({ id: payouts.id }).from(payouts).where(eq(payouts.status, "pending")).limit(20);
    await Promise.allSettled(pending.map((p) => sendPayout(db, paystackTransfers, p.id)));
    return Response.json(result);
  } catch (e) {
    console.error("paystack webhook failed", e);
    // 500 makes Paystack retry; the stored event + idempotent handlers make the retry safe.
    return Response.json({ error: "processing failed" }, { status: 500 });
  }
}
