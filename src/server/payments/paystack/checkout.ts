// Paystack Checkout (test mode): used to pay a salary into a user's PaySplit account when Dedicated
// NUBAN isn't enabled for the business. The charge.success webhook is matched by customer code.
import "server-only";
import { paystack } from "./client";

export async function initializeTestSalaryPayment(input: { email: string; amount: bigint; userId: string; callbackUrl: string }) {
  return paystack<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: input.email,
      amount: input.amount,
      callback_url: input.callbackUrl,
      channels: ["card", "bank", "bank_transfer", "ussd"],
      metadata: { purpose: "paysplit_test_salary", user_id: input.userId },
    },
  });
}
