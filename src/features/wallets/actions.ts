"use server";

// Wallet mutations (mock). Backend: insert into wallets + ledger_accounts for the signed-in user.
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { walletSchema, type WalletInput } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));

export async function saveWallet(input: WalletInput & { id?: string }): Promise<FormState<{ id: string }>> {
  const parsed = walletSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  return { status: "success", data: { id: input.id ?? `wal_${Date.now()}` } };
}

export async function deleteWallet(id: string): Promise<FormState> {
  await wait();
  if (!id) return { status: "error", message: "Wallet not found" };
  return { status: "success" };
}

export async function moveFromWallet(input: { id: string; amount: number; to: "spend" }): Promise<FormState> {
  await wait();
  if (input.amount <= 0) return { status: "error", fieldErrors: { amount: "Enter an amount above ₦0" } };
  return { status: "success" };
}
