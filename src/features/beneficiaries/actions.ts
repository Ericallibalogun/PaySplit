"use server";

// Beneficiary mutations (mock). Backend: Paystack /bank/resolve + /transferrecipient.
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { beneficiarySchema, type BeneficiaryInput } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));

const demoNames = ["ALL DABBS", "FOLASADE ADEYEMI", "CHINEDU OKAFOR", "AMINA BELLO", "IFEOMA NWOSU"];

export async function resolveAccountName(input: { bankCode: string; accountNumber: string }): Promise<FormState<{ accountName: string }>> {
  await wait(700);
  if (!/^\d{10}$/.test(input.accountNumber) || !input.bankCode) return { status: "error", message: "Enter a 10-digit account number and choose a bank" };
  if (input.accountNumber.startsWith("000")) return { status: "error", message: "We couldn't find this account. Check the number and bank." };
  const idx = Number(input.accountNumber.at(-1)) % demoNames.length;
  return { status: "success", data: { accountName: demoNames[idx]! } };
}

export async function saveBeneficiary(input: BeneficiaryInput & { id?: string }): Promise<FormState<{ id: string }>> {
  const parsed = beneficiarySchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  return { status: "success", data: { id: input.id ?? `ben_${Date.now()}` } };
}

export async function deleteBeneficiary(id: string): Promise<FormState> {
  await wait();
  return id ? { status: "success" } : { status: "error", message: "Beneficiary not found" };
}
