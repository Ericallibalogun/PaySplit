// Vercel daily cron (GET with "Authorization: Bearer $CRON_SECRET"). Runs the split for users whose
// payday is today and who received salary this cycle but haven't been split yet (auto mode off, or a
// missed webhook). The split_runs unique key makes it safe to overlap with webhooks and the button.
import { and, eq, isNotNull } from "drizzle-orm";
import { connection } from "next/server";
import { env } from "@/lib/env";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { cycleKeyFor } from "@/server/split-engine/allocate";
import { runSplit } from "@/server/split-engine/run-split";
import { bearerMatches } from "../../jobs/sweep/route";

export async function GET(req: Request) {
  await connection(); // request-time only, never prerendered
  if (!bearerMatches(req, env("CRON_SECRET"))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const db = getDb();
  const now = new Date();
  const today = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric" }).format(now));
  const due = await db.select({ id: users.id, payday: users.payday }).from(users).where(and(isNotNull(users.payday), eq(users.kycStatus, "approved")));
  const results: Record<string, number> = {};
  for (const u of due) {
    // Payday 31 in a 30-day month runs on the last day.
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    if (Math.min(u.payday!, lastDay) > today) continue;
    const r = await runSplit(db, { userId: u.id, cycleKey: cycleKeyFor(now), trigger: "cron" });
    results[r.status] = (results[r.status] ?? 0) + 1;
  }
  return Response.json({ ok: true, checked: due.length, results });
}
