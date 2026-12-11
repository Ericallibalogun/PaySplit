"use server";

// Wallet mutations. Live mode writes to Postgres for the signed-in user; demo mode only validates.
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { formatNaira } from "@/lib/money";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { splitRules, wallets } from "@/server/db/schema";
import { balanceOf } from "@/server/ledger/balances";
import { lockCollection, postEntry, walletAccount } from "@/server/ledger/post-entry";
import { walletSchema, type WalletInput } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));

export async function saveWallet(input: WalletInput & { id?: string }): Promise<FormState<{ id: string }>> {
  const parsed = walletSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success", data: { id: input.id ?? `wal_${Date.now()}` } };
  }
  const userId = await requireUserId();
  const db = getDb();
  const values = { name: parsed.data.name, category: parsed.data.category, color: parsed.data.color, target: parsed.data.noTarget || !parsed.data.target ? null : BigInt(parsed.data.target) };
  let id = input.id;
  if (id) {
    const [row] = await db.update(wallets).set(values).where(and(eq(wallets.id, id), eq(wallets.userId, userId), isNull(wallets.archivedAt))).returning({ id: wallets.id });
    if (!row) return { status: "error", message: "Wallet not found" };
  } else {
    const [row] = await db.insert(wallets).values({ ...values, userId }).returning({ id: wallets.id });
    id = row!.id;
    await walletAccount(db, userId, id);
  }
  revalidatePath("/destination");
  return { status: "success", data: { id } };
}

/** Archives a wallet. It must be empty first, and rules pointing at it are deleted. */
export async function deleteWallet(id: string): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait();
    return id ? { status: "success" } : { status: "error", message: "Wallet not found" };
  }
  const userId = await requireUserId();
  const db = getDb();
  const w = await db.query.wallets.findFirst({ where: and(eq(wallets.id, id), eq(wallets.userId, userId), isNull(wallets.archivedAt)) });
  if (!w) return { status: "error", message: "Wallet not found" };
  const bal = await balanceOf(db, await walletAccount(db, userId, id));
  if (bal > 0n) return { status: "error", message: `Move the ${formatNaira(Number(bal))} in this wallet out before deleting it.` };
  await db.transaction(async (tx) => {
    await tx.update(splitRules).set({ deletedAt: new Date() }).where(and(eq(splitRules.walletId, id), eq(splitRules.userId, userId)));
    await tx.update(wallets).set({ archivedAt: new Date() }).where(eq(wallets.id, id));
  });
  revalidatePath("/destination");
  return { status: "success" };
}

/** Moves money from a wallet back to the spend (collection) balance. */
export async function moveFromWallet(input: { id: string; amount: number; to: "spend" }): Promise<FormState> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) return { status: "error", fieldErrors: { amount: "Enter an amount above ₦0" } };
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success" };
  }
  const userId = await requireUserId();
  const db = getDb();
  const w = await db.query.wallets.findFirst({ where: and(eq(wallets.id, input.id), eq(wallets.userId, userId), isNull(wallets.archivedAt)) });
  if (!w) return { status: "error", message: "Wallet not found" };
  const amount = BigInt(input.amount);
  const result = await db.transaction(async (tx) => {
    const collection = await lockCollection(tx, userId);
    const acc = await walletAccount(tx, userId, w.id);
    const bal = await balanceOf(tx, acc);
    if (amount > bal) return { status: "error" as const, fieldErrors: { amount: `This wallet has ${formatNaira(Number(bal))}` } };
    await postEntry(tx, {
      userId,
      kind: "wallet_move",
      reference: `move_${w.id}_${Date.now()}`,
      description: `Moved from ${w.name}`,
      meta: { walletId: w.id, destinationName: w.name },
      lines: [
        { accountId: acc, amount: -amount },
        { accountId: collection, amount },
      ],
    });
    return { status: "success" as const };
  });
  revalidatePath(`/destination/wallets/${w.id}`);
  return result;
}
