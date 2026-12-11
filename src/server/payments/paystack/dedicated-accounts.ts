// Customer + dedicated virtual account (DVA). In test mode preferred_bank is "test-bank".
import "server-only";
import { paystack } from "./client";

type Customer = { id: number; customer_code: string };
export type DedicatedAccount = { id: number; account_name: string; account_number: string; bank: { name: string; slug: string } };

export async function createCustomer(input: { email: string; firstName: string; lastName: string; phone?: string | null }) {
  return paystack<Customer>("/customer", { method: "POST", body: { email: input.email, first_name: input.firstName, last_name: input.lastName, phone: input.phone ?? undefined } });
}

export async function createDedicatedAccount(customerCode: string) {
  const preferred = process.env.PAYSTACK_PREFERRED_BANK ?? "test-bank";
  return paystack<DedicatedAccount>("/dedicated_account", { method: "POST", body: { customer: customerCode, preferred_bank: preferred } });
}
