import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { payouts, virtualAccounts, webhookEvents } from "@/server/db/schema";
import { userBalances } from "@/server/ledger/balances";
import { handlePaystackEvent, verifyPaystackSignature } from "@/server/payments/paystack/webhook";
import { makeBeneficiary, makeRule, makeUser, makeWallet, resetDb, testDb } from "./helpers";

const db = testDb();
beforeEach(resetDb);
afterAll(async () => {
  await (db.$client as unknown as { end: () => Promise<void> }).end();
});

const charge = (accountNumber: string, amount: number, reference = "T_ref_1") =>
  JSON.stringify({
    event: "charge.success",
    data: {
      id: 3001,
      reference,
      amount,
      status: "success",
      channel: "dedicated_nuban",
      customer: { customer_code: "CUS_x", email: "a@b.c" },
      authorization: { channel: "dedicated_nuban", receiver_bank_account_number: accountNumber, sender_name: "APEX LTD" },
    },
  });

describe("paystack webhook", () => {
  it("verifies the HMAC-SHA512 signature", () => {
    const body = '{"event":"x","data":{}}';
    const sig = createHmac("sha512", "sk_test_secret").update(body).digest("hex");
    expect(verifyPaystackSignature(body, sig, "sk_test_secret")).toBe(true);
    expect(verifyPaystackSignature(body, sig, "sk_test_other")).toBe(false);
    expect(verifyPaystackSignature(body + " ", sig, "sk_test_secret")).toBe(false);
    expect(verifyPaystackSignature(body, null, "sk_test_secret")).toBe(false);
  });

  it("records a DVA pay-in once, splits it, and treats a replay as a duplicate", async () => {
    const u = await makeUser();
    const w = await makeWallet(u);
    const b = await makeBeneficiary(u);
    await makeRule(u, { priority: 1, bps: 1000, walletId: w });
    await makeRule(u, { priority: 2, fixed: 5_000_000n, beneficiaryId: b });
    await db.insert(virtualAccounts).values({ userId: u, customerCode: "CUS_x", bankName: "Test Bank", accountNumber: "9930000902", accountName: "PaySplit/Test" });

    const body = charge("9930000902", 65_000_000);
    expect(await handlePaystackEvent(db, body)).toMatchObject({ status: "processed" });
    expect(await handlePaystackEvent(db, body)).toMatchObject({ status: "duplicate" });

    const bal = await userBalances(db, u);
    expect(bal.wallets.get(w)).toBe(6_500_000n);
    expect(bal.inFlight).toBe(5_000_000n);
    expect(bal.collection).toBe(53_500_000n);
    expect(await db.$count(payouts)).toBe(1);
    expect(await db.$count(webhookEvents)).toBe(1);
  });

  it("applies transfer outcomes by reference and ignores unknown accounts", async () => {
    expect(await handlePaystackEvent(db, charge("0000000000", 100))).toMatchObject({ status: "ignored" });
    expect(await handlePaystackEvent(db, JSON.stringify({ event: "transfer.success", data: { id: 1, reference: "ps_unknown_1" } }))).toMatchObject({ status: "ignored" });
  });
});
