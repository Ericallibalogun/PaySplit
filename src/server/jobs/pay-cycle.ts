// Pay-day job: runs the split for verified users whose payday has arrived this month and who have
// salary in this cycle that hasn't been split yet (auto mode off, or a missed webhook).
// split_runs is unique per user and month, so overlapping with webhooks or the button is safe.
import { and, eq, isNotNull } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { cycleKeyFor } from "@/server/split-engine/allocate";
import { runSplit } from "@/server/split-engine/run-split";

/** Day of month and days in month, in Lagos time. */
export function lagosDay(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const year = get("year");
  const month = get("month");
  return { day: get("day"), daysInMonth: new Date(Date.UTC(year, month, 0)).getUTCDate() };
}

export async function runPayCycle(db: Db, now = new Date()) {
  const { day, daysInMonth } = lagosDay(now);
  const due = await db.select({ id: users.id, payday: users.payday }).from(users).where(and(isNotNull(users.payday), eq(users.kycStatus, "approved")));
  const results: Record<string, number> = {};
  for (const u of due) {
    // Payday 31 in a 30-day month runs on the last day.
    if (Math.min(u.payday!, daysInMonth) > day) continue;
    const r = await runSplit(db, { userId: u.id, cycleKey: cycleKeyFor(now), trigger: "cron" });
    results[r.status] = (results[r.status] ?? 0) + 1;
  }
  return { checked: due.length, results };
}
