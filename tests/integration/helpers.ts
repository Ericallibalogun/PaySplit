import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { createDb, type Db } from "@/server/db/client";
import { beneficiaries, splitRules, users, wallets } from "@/server/db/schema";
import type { TransferProvider, TransferStatus } from "@/server/payouts/payouts";

export const TEST_DB_URL = process.env.TEST_DATABASE_URL ?? "postgres://paysplit:paysplit@localhost:5432/paysplit_test";

let db: Db | undefined;
export function testDb(): Db {
  db ??= createDb(TEST_DB_URL);
  return db;
}

export async function resetDb() {
  await testDb().execute(sql`truncate users, webhook_events, journal_entries, journal_lines cascade`);
  // users cascade also empties ledger_accounts; put back the shared external account.
  await testDb().execute(sql`insert into ledger_accounts (user_id, kind) select null, 'external' where not exists (select 1 from ledger_accounts where kind = 'external')`);
}

export async function makeUser(opts: { kyc?: boolean; autoSplit?: boolean; salary?: bigint } = {}) {
  const id = randomUUID();
  await testDb().insert(users).values({
    id,
    email: `${id}@test.local`,
    firstName: "Test",
    lastName: "User",
    kycStatus: opts.kyc === false ? "not_started" : "approved",
    kycTier: opts.kyc === false ? 0 : 2,
    autoSplit: opts.autoSplit ?? true,
    monthlySalary: opts.salary ?? 65_000_000n,
  });
  return id;
}

export async function makeWallet(userId: string, name = "Rent") {
  const [w] = await testDb().insert(wallets).values({ userId, name, category: "rent", color: "#33A7F5" }).returning();
  return w!.id;
}

export async function makeBeneficiary(userId: string, name = "Mum") {
  const [b] = await testDb()
    .insert(beneficiaries)
    .values({ userId, name: name.toUpperCase(), nickname: name, bankCode: "058", bankName: "GTBank", accountNumber: String(Math.floor(1e9 + Math.random() * 8e9)), category: "family", recipientCode: `RCP_${name.toLowerCase()}` })
    .returning();
  return b!.id;
}

export async function makeRule(userId: string, r: { priority: number; fixed?: bigint; bps?: number; walletId?: string; beneficiaryId?: string; status?: "active" | "paused" }) {
  const [row] = await testDb()
    .insert(splitRules)
    .values({
      userId,
      name: `rule ${r.priority}`,
      priority: r.priority,
      status: r.status ?? "active",
      valueKind: r.fixed !== undefined ? "fixed" : "percentage",
      amount: r.fixed ?? null,
      bps: r.bps ?? null,
      destinationType: r.walletId ? "wallet" : "beneficiary",
      walletId: r.walletId ?? null,
      beneficiaryId: r.beneficiaryId ?? null,
    })
    .returning();
  return row!.id;
}

/** In-memory payments provider: records transfers by reference like Paystack does (duplicate reference = no new transfer). */
export class FakeProvider implements TransferProvider {
  transfers = new Map<string, { amount: bigint; status: TransferStatus }>();
  calls = 0;
  nextStatus: TransferStatus = "pending";
  failNextCall = false;
  async createTransfer(input: { reference: string; amount: bigint }) {
    this.calls++;
    if (this.failNextCall) {
      this.failNextCall = false;
      throw new Error("network timeout");
    }
    const existing = this.transfers.get(input.reference);
    if (existing) return { status: existing.status, transferCode: `TRF_${input.reference}` };
    this.transfers.set(input.reference, { amount: input.amount, status: this.nextStatus });
    return { status: this.nextStatus, transferCode: `TRF_${input.reference}` };
  }
  async verifyTransfer(reference: string) {
    const t = this.transfers.get(reference);
    return t ? { status: t.status } : null;
  }
}
