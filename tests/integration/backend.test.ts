import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createBackend } from "@/backend/app";
import { payouts, splitRuns, virtualAccounts } from "@/server/db/schema";
import { lagosDay } from "@/server/jobs/pay-cycle";
import { recordPayIn } from "@/server/payments/pay-in";
import { FakeProvider, makeBeneficiary, makeRule, makeUser, makeWallet, resetDb, testDb } from "./helpers";

const db = testDb();
const PAYSTACK = "sk_test_backend";
const JOBS = "jobs-secret-0123456789";
const transfers = new FakeProvider();
const app = createBackend({
  db: () => db,
  transfers,
  verifyUser: async (token) => (token.startsWith("user:") ? token.slice(5) : null),
  secrets: { paystack: () => PAYSTACK, jobs: () => JOBS },
});

beforeEach(resetDb);
afterAll(async () => {
  await (db.$client as unknown as { end: () => Promise<void> }).end();
});

const signed = (body: string) => ({ "x-paystack-signature": createHmac("sha512", PAYSTACK).update(body).digest("hex"), "content-type": "application/json" });

describe("backend service", () => {
  it("health is open, jobs need the shared secret", async () => {
    expect((await app.request("/health")).status).toBe(200);
    expect((await app.request("/jobs/sweep", { method: "POST" })).status).toBe(401);
    expect((await app.request("/jobs/sweep", { method: "POST", headers: { authorization: "Bearer nope" } })).status).toBe(401);
    const ok = await app.request("/jobs/sweep", { method: "POST", headers: { authorization: `Bearer ${JOBS}` } });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ ok: true, sent: 0 });
  });

  it("rejects an unsigned webhook and processes a signed salary pay-in end to end", async () => {
    const userId = await makeUser();
    await db.insert(virtualAccounts).values({ userId, customerCode: "CUS_1", bankName: "Test Bank", accountNumber: "9930000099", accountName: "PAYSPLIT/TEST" });
    const mum = await makeBeneficiary(userId);
    await makeRule(userId, { priority: 1, fixed: 10_000_000n, beneficiaryId: mum });

    const body = JSON.stringify({
      event: "charge.success",
      data: { id: 1, reference: "T_salary_1", amount: 65_000_000, status: "success", channel: "dedicated_nuban", customer: { customer_code: "CUS_1", email: "x@y.z" }, authorization: { channel: "dedicated_nuban", receiver_bank_account_number: "9930000099", sender_name: "ACME" } },
    });
    expect((await app.request("/webhooks/paystack", { method: "POST", body, headers: { "x-paystack-signature": "bad" } })).status).toBe(401);

    const res = await app.request("/webhooks/paystack", { method: "POST", body, headers: signed(body) });
    expect(res.status).toBe(200);
    const [p] = await db.select().from(payouts).where(eq(payouts.userId, userId));
    expect(p).toBeDefined();
    expect(p!.status).not.toBe("pending"); // the backend sent it straight after the split
  });

  it("runs a manual split for the token's user only, once per month", async () => {
    expect((await app.request("/splits/run", { method: "POST" })).status).toBe(401);
    const userId = await makeUser({ autoSplit: false });
    const rent = await makeWallet(userId);
    await makeRule(userId, { priority: 1, bps: 2000, walletId: rent });
    await recordPayIn(db, { userId, amount: 50_000_000n, providerReference: "manual_1" });

    const auth = { authorization: `Bearer user:${userId}` };
    const res = await app.request("/splits/run", { method: "POST", headers: auth });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "completed", allocated: 10_000_000 });
    expect((await app.request("/splits/run", { method: "POST", headers: auth })).status).toBe(409);
    expect(await db.select().from(splitRuns).where(eq(splitRuns.userId, userId))).toHaveLength(1);
  });

  it("refuses webhooks and manual splits when their keys are missing", async () => {
    const bare = createBackend({ db: () => db, transfers, verifyUser: null, secrets: { paystack: () => "", jobs: () => JOBS } });
    const body = "{}";
    const forged = { "x-paystack-signature": createHmac("sha512", "").update(body).digest("hex") };
    expect((await bare.request("/webhooks/paystack", { method: "POST", body, headers: forged })).status).toBe(503);
    expect((await bare.request("/splits/run", { method: "POST", headers: { authorization: "Bearer user:x" } })).status).toBe(503);
  });

  it("works out the Lagos day across the UTC midnight boundary", () => {
    expect(lagosDay(new Date("2026-12-31T23:30:00Z"))).toEqual({ day: 1, daysInMonth: 31 }); // already 1 Jan in Lagos
    expect(lagosDay(new Date("2027-02-10T12:00:00Z"))).toEqual({ day: 10, daysInMonth: 28 });
  });
});
