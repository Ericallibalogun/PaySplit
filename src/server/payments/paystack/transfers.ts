// Banks, account-name lookup, transfer recipients and transfers (implements TransferProvider).
import "server-only";
import type { TransferProvider, TransferStatus } from "@/server/payouts/payouts";
import { paystack, PaystackError } from "./client";

export type PaystackBank = { name: string; code: string; slug: string; active: boolean };

export async function listBanks(): Promise<PaystackBank[]> {
  return paystack<PaystackBank[]>("/bank?country=nigeria&currency=NGN&perPage=100");
}

export async function resolveAccount(accountNumber: string, bankCode: string): Promise<{ account_name: string; account_number: string }> {
  return paystack(`/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`);
}

export async function createRecipient(input: { name: string; accountNumber: string; bankCode: string }): Promise<string> {
  const r = await paystack<{ recipient_code: string }>("/transferrecipient", {
    method: "POST",
    body: { type: "nuban", name: input.name, account_number: input.accountNumber, bank_code: input.bankCode, currency: "NGN" },
  });
  return r.recipient_code;
}

function mapStatus(s: string): TransferStatus {
  if (s === "success") return "success";
  if (s === "failed" || s === "abandoned" || s === "rejected") return "failed";
  if (s === "reversed") return "reversed";
  return "pending"; // pending, otp, received, queued, processing
}

export const paystackTransfers: TransferProvider = {
  async createTransfer({ reference, amount, recipientCode, reason }) {
    try {
      const r = await paystack<{ status: string; transfer_code: string }>("/transfer", {
        method: "POST",
        body: { source: "balance", amount, recipient: recipientCode, reference, reason, currency: "NGN" },
      });
      return { status: mapStatus(r.status), transferCode: r.transfer_code };
    } catch (e) {
      // Same reference already used: ask Paystack what happened to the original instead of failing.
      if (e instanceof PaystackError && e.status === 400 && /reference/i.test(e.message)) {
        const v = await this.verifyTransfer(reference);
        if (v) return v;
      }
      throw e;
    }
  },
  async verifyTransfer(reference) {
    try {
      const r = await paystack<{ status: string; transfer_code: string }>(`/transfer/verify/${encodeURIComponent(reference)}`);
      return { status: mapStatus(r.status), transferCode: r.transfer_code };
    } catch (e) {
      if (e instanceof PaystackError && e.status === 404) return null;
      throw e;
    }
  },
};
