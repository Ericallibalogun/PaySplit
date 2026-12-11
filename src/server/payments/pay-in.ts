// Records money arriving in a user's virtual account and, in auto mode, runs the split.
import { eq } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { ensureUserAccounts, externalAccount, postEntry } from "@/server/ledger/post-entry";
import { notify } from "@/server/notifications/notify";
import { cycleKeyFor } from "@/server/split-engine/allocate";
import { runSplit, type RunSplitResult } from "@/server/split-engine/run-split";
import { formatNaira } from "@/lib/money";

export async function recordPayIn(
  db: Db,
  input: { userId: string; amount: bigint; providerReference: string; sender?: string; paidAt?: Date },
): Promise<{ created: boolean; entryId: string; split?: RunSplitResult }> {
  if (input.amount <= 0n) throw new Error("pay-in amount must be positive");
  const { created, entryId } = await db.transaction(async (tx) => {
    const { collection } = await ensureUserAccounts(tx, input.userId);
    const external = await externalAccount(tx);
    const res = await postEntry(tx, {
      userId: input.userId,
      kind: "pay_in",
      reference: `payin_${input.providerReference}`,
      description: input.sender ? `Salary from ${input.sender}` : "Money received",
      meta: { sender: input.sender ?? null, providerReference: input.providerReference, paidAt: input.paidAt?.toISOString() ?? null },
      lines: [
        { accountId: external, amount: -input.amount },
        { accountId: collection, amount: input.amount },
      ],
    });
    if (res.created) {
      await notify(tx, { userId: input.userId, kind: "salary", title: "Salary received", body: `${formatNaira(Number(input.amount))} landed in your PaySplit account.`, href: "/transactions" });
    }
    return res;
  });
  if (!created) return { created, entryId };

  const user = await db.query.users.findFirst({ where: eq(users.id, input.userId), columns: { autoSplit: true } });
  if (!user?.autoSplit) return { created, entryId };
  const split = await runSplit(db, { userId: input.userId, cycleKey: cycleKeyFor(new Date()), trigger: "pay_in", payInEntryId: entryId });
  return { created, entryId, split };
}
