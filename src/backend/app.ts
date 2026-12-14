// PaySplit backend service (deployed on Railway). Owns everything that moves money:
//   POST /webhooks/paystack   Paystack events (salary pay-ins, transfer outcomes, DVA assignment)
//   POST /splits/run          "Run split now" for the signed-in user (Supabase access token)
//   POST /jobs/sweep          send pending payouts, reconcile stuck ones (also runs on a timer)
//   POST /jobs/pay-cycle      payday splits (also runs on a timer)
//   GET  /health
// The Next.js app on Vercel serves the screens and never talks to Paystack transfers directly.
import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "@/server/db/client";
import { payouts } from "@/server/db/schema";
import { runPayCycle } from "@/server/jobs/pay-cycle";
import { handlePaystackEvent, verifyPaystackSignature } from "@/server/payments/paystack/webhook";
import { sendPayout, sweepPayouts, type TransferProvider } from "@/server/payouts/payouts";
import { cycleKeyFor } from "@/server/split-engine/allocate";
import { runSplit } from "@/server/split-engine/run-split";

export type BackendDeps = {
  db: () => Db;
  transfers: TransferProvider;
  /** Resolves a Supabase access token to a user id, or null when invalid. */
  verifyUser: ((token: string) => Promise<string | null>) | null;
  secrets: { paystack: () => string; jobs: () => string };
};

export function bearerMatches(header: string | undefined, secret: string) {
  if (!secret) return false;
  const got = Buffer.from(header ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Sends payouts that are still pending (just created by a split). Failures are left for the sweep. */
export async function sendPendingPayouts(db: Db, transfers: TransferProvider, ids?: string[]) {
  const list = ids ?? (await db.select({ id: payouts.id }).from(payouts).where(eq(payouts.status, "pending")).limit(20)).map((p) => p.id);
  const settled = await Promise.allSettled(list.map((id) => sendPayout(db, transfers, id)));
  for (const s of settled) if (s.status === "rejected") console.error("[payouts] send failed", s.reason instanceof Error ? s.reason.message : s.reason);
}

export function createBackend(deps: BackendDeps) {
  const app = new Hono();

  app.onError((err, c) => {
    console.error("[backend]", c.req.method, c.req.path, err);
    return c.json({ error: "internal error" }, 500);
  });

  app.get("/health", (c) => c.json({ ok: true }));

  app.post("/webhooks/paystack", async (c) => {
    const secret = deps.secrets.paystack();
    if (!secret) return c.json({ error: "paystack not configured" }, 503);
    const raw = await c.req.text();
    if (!verifyPaystackSignature(raw, c.req.header("x-paystack-signature") ?? null, secret)) {
      return c.json({ error: "invalid signature" }, 401);
    }
    const db = deps.db();
    try {
      const result = await handlePaystackEvent(db, raw);
      await sendPendingPayouts(db, deps.transfers);
      return c.json(result);
    } catch (e) {
      console.error("[webhook] paystack processing failed", e);
      // 500 makes Paystack retry; the stored event and idempotent handlers make the retry safe.
      return c.json({ error: "processing failed" }, 500);
    }
  });

  app.post("/splits/run", async (c) => {
    if (!deps.verifyUser) return c.json({ error: "auth not configured" }, 503);
    const token = c.req.header("authorization")?.replace(/^Bearer /, "");
    const userId = token ? await deps.verifyUser(token) : null;
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    const db = deps.db();
    const res = await runSplit(db, { userId, cycleKey: cycleKeyFor(new Date()), trigger: "manual" });
    if (res.status === "already_run" || res.status === "nothing_to_do") return c.json(res, 409);
    await sendPendingPayouts(db, deps.transfers, res.payoutIds);
    return c.json({ status: res.status, runId: res.runId, allocated: Number(res.allocated), remainder: Number(res.remainder), payouts: res.payoutIds.length });
  });

  app.post("/jobs/sweep", async (c) => {
    if (!bearerMatches(c.req.header("authorization"), deps.secrets.jobs())) return c.json({ error: "unauthorized" }, 401);
    return c.json({ ok: true, ...(await sweepPayouts(deps.db(), deps.transfers)) });
  });

  app.post("/jobs/pay-cycle", async (c) => {
    if (!bearerMatches(c.req.header("authorization"), deps.secrets.jobs())) return c.json({ error: "unauthorized" }, 401);
    return c.json({ ok: true, ...(await runPayCycle(deps.db())) });
  });

  return app;
}
