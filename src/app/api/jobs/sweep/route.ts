// Called every 15 minutes by GitHub Actions with a shared secret:
// send pending payouts and reconcile ones stuck in "sending" with Paystack.
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { getDb } from "@/server/db/client";
import { paystackTransfers } from "@/server/payments/paystack/transfers";
import { sweepPayouts } from "@/server/payouts/payouts";

export function bearerMatches(req: Request, secret: string) {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(req: Request) {
  if (!bearerMatches(req, env("SWEEP_SECRET"))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const summary = await sweepPayouts(getDb(), paystackTransfers);
  return Response.json({ ok: true, ...summary });
}
