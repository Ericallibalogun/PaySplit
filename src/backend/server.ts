// Entry point for the Railway service: `npm run backend:start`.
// Serves the HTTP API and runs the background jobs on timers, so no external cron is needed.
import { serve } from "@hono/node-server";
import { createClient } from "@supabase/supabase-js";
import { getDb } from "@/server/db/client";
import { runPayCycle } from "@/server/jobs/pay-cycle";
import { paystackTransfers } from "@/server/payments/paystack/transfers";
import { sweepPayouts } from "@/server/payouts/payouts";
import { createBackend } from "./app";
import { runMigrations } from "./migrate";

const required = ["DATABASE_URL", "PAYSTACK_SECRET_KEY", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "BACKEND_SECRET"] as const;
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`[backend] missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const app = createBackend({
  db: getDb,
  transfers: paystackTransfers,
  verifyUser: async (token) => (await supabase.auth.getUser(token)).data.user?.id ?? null,
  secrets: { paystack: () => process.env.PAYSTACK_SECRET_KEY!, jobs: () => process.env.BACKEND_SECRET! },
});

async function main() {
  if (process.env.RUN_MIGRATIONS !== "false") {
    await runMigrations(process.env.DATABASE_URL!);
    console.log("[backend] migrations up to date");
  }
  const port = Number(process.env.PORT ?? 4000);
  serve({ fetch: app.fetch, port }, () => console.log(`[backend] listening on :${port}`));
  every("sweep", 5 * 60_000, () => sweepPayouts(getDb(), paystackTransfers));
  every("pay-cycle", 60 * 60_000, () => runPayCycle(getDb()));
}

/** Runs a job on an interval, never overlapping with itself. */
function every(name: string, ms: number, job: () => Promise<unknown>) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const r = await job();
      console.log(`[job:${name}]`, JSON.stringify(r));
    } catch (e) {
      console.error(`[job:${name}] failed`, e instanceof Error ? e.message : e);
    } finally {
      running = false;
    }
  };
  setTimeout(tick, 10_000);
  setInterval(tick, ms);
}

main().catch((e) => {
  console.error("[backend] failed to start", e);
  process.exit(1);
});
