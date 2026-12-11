import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { journalLines, payouts, splitAllocations, splitRuns } from "@/server/db/schema";
import { userBalances } from "@/server/ledger/balances";
import { ensureUserAccounts, externalAccount, postEntry } from "@/server/ledger/post-entry";
import { recordPayIn } from "@/server/payments/pay-in";
import { applyTransferOutcome, sendPayout, sweepPayouts } from "@/server/payouts/payouts";
import { cycleKeyFor } from "@/server/split-engine/allocate";
import { runSplit } from "@/server/split-engine/run-split";
import { FakeProvider, makeBeneficiary, makeRule, makeUser, makeWallet, resetDb, testDb } from "./helpers";

const db = testDb();
const cycle = () => cycleKeyFor(new Date());

async function ledgerTotal() {
  const [r] = await db.select({ t: sql<string>`coalesce(sum(${journalLines.amount}),0)` }).from(journalLines);
  return BigInt(r!.t);
}

beforeEach(resetDb);
afterAll(async () => {
  await (db.$client as unknown as { end: () => Promise<void> }).end();
});

describe("ledger", () => {
  it("rejects an entry whose lines don't sum to zero, in the app and in the database", async () => {
    const u = await makeUser();
    const { collection } = await ensureUserAccounts(db, u);
    const ext = await externalAccount(db);
    await expect(db.transaction((tx) => postEntry(tx, { userId: u, kind: "pay_in", reference: "bad1", description: "x", lines: [{ accountId: ext, amount: -5n }, { accountId: collection, amount: 4n }] }))).rejects.toThrow(/sum/);
    // Bypass the app check: the deferred trigger still refuses at commit.
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`insert into journal_entries (id, user_id, kind, reference, description) values ('00000000-0000-0000-0000-000000000001', ${u}, 'pay_in', 'bad2', 'x')`);
        await tx.execute(sql`insert into journal_lines (entry_id, account_id, amount) values ('00000000-0000-0000-0000-000000000001', ${collection}, 100)`);
      }),
    ).rejects.toThrow();
  });

  it("is append-only and idempotent by reference", async () => {
    const u = await makeUser();
    const { collection } = await ensureUserAccounts(db, u);
    const ext = await externalAccount(db);
    const post = () => db.transaction((tx) => postEntry(tx, { userId: u, kind: "pay_in", reference: "same-ref", description: "x", lines: [{ accountId: ext, amount: -100n }, { accountId: collection, amount: 100n }] }));
    expect((await post()).created).toBe(true);
    expect((await post()).created).toBe(false);
    expect((await userBalances(db, u)).collection).toBe(100n);
    await expect(db.execute(sql`update journal_lines set amount = amount * 2`)).rejects.toMatchObject({ cause: { message: expect.stringMatching(/append-only/) } });
  });
});

describe("pay-in and split run", () => {
  it("splits a pay-in into wallets and payouts and leaves the remainder as spend balance", async () => {
    const u = await makeUser();
    const rent = await makeWallet(u, "Rent");
    const mum = await makeBeneficiary(u, "Mum");
    await makeRule(u, { priority: 1, bps: 2000, walletId: rent });
    await makeRule(u, { priority: 2, fixed: 8_000_000n, beneficiaryId: mum });

    const res = await recordPayIn(db, { userId: u, amount: 65_000_000n, providerReference: "chg_1", sender: "Apex Ltd" });
    expect(res.split).toMatchObject({ status: "completed", allocated: 21_000_000n, remainder: 44_000_000n });

    const b = await userBalances(db, u);
    expect(b.wallets.get(rent)).toBe(13_000_000n);
    expect(b.inFlight).toBe(8_000_000n);
    expect(b.collection).toBe(44_000_000n);
    expect(await ledgerTotal()).toBe(0n);
  });

  it("never runs twice for a cycle: replayed webhook, double click and concurrent triggers", async () => {
    const u = await makeUser();
    const w = await makeWallet(u);
    await makeRule(u, { priority: 1, bps: 5000, walletId: w });

    const first = await recordPayIn(db, { userId: u, amount: 100_000n, providerReference: "chg_dup" });
    const replay = await recordPayIn(db, { userId: u, amount: 100_000n, providerReference: "chg_dup" });
    expect(first.split?.status).toBe("completed");
    expect(replay.created).toBe(false);

    const concurrent = await Promise.all(Array.from({ length: 5 }, () => runSplit(db, { userId: u, cycleKey: cycle(), trigger: "manual" })));
    expect(concurrent.every((r) => r.status === "already_run")).toBe(true);
    expect(await db.$count(splitRuns, eq(splitRuns.userId, u))).toBe(1);
    expect((await userBalances(db, u)).wallets.get(w)).toBe(50_000n);
  });

  it("concurrent first runs for the same cycle produce exactly one run", async () => {
    const u = await makeUser({ autoSplit: false });
    const w = await makeWallet(u);
    await makeRule(u, { priority: 1, fixed: 30_000n, walletId: w });
    await recordPayIn(db, { userId: u, amount: 100_000n, providerReference: "chg_c" });
    const results = await Promise.all(Array.from({ length: 6 }, () => runSplit(db, { userId: u, cycleKey: cycle(), trigger: "manual" })));
    expect(results.filter((r) => r.status === "completed")).toHaveLength(1);
    expect((await userBalances(db, u)).wallets.get(w)).toBe(30_000n);
  });

  it("enforces the KYC gate on the server: beneficiary rules are skipped for unverified users", async () => {
    const u = await makeUser({ kyc: false });
    const w = await makeWallet(u);
    const b = await makeBeneficiary(u);
    await makeRule(u, { priority: 1, fixed: 10_000n, beneficiaryId: b });
    await makeRule(u, { priority: 2, fixed: 20_000n, walletId: w });
    const res = await recordPayIn(db, { userId: u, amount: 100_000n, providerReference: "chg_kyc" });
    expect(res.split?.status).toBe("partial");
    const allocs = await db.select().from(splitAllocations);
    expect(allocs.map((a) => a.outcome).sort()).toEqual(["allocated", "skipped_kyc"]);
    expect(await db.$count(payouts)).toBe(0);
  });

  it("does nothing (and does not burn the cycle) when no salary has arrived", async () => {
    const u = await makeUser();
    const w = await makeWallet(u);
    await makeRule(u, { priority: 1, fixed: 1n, walletId: w });
    expect(await runSplit(db, { userId: u, cycleKey: cycle(), trigger: "cron" })).toMatchObject({ status: "nothing_to_do" });
    expect(await db.$count(splitRuns)).toBe(0);
  });

  it("ignores paused and deleted rules", async () => {
    const u = await makeUser();
    const w = await makeWallet(u);
    await makeRule(u, { priority: 1, fixed: 10_000n, walletId: w, status: "paused" });
    await makeRule(u, { priority: 2, fixed: 5_000n, walletId: w });
    await recordPayIn(db, { userId: u, amount: 100_000n, providerReference: "chg_p" });
    expect((await userBalances(db, u)).wallets.get(w)).toBe(5_000n);
  });
});

describe("payouts", () => {
  async function setup() {
    const u = await makeUser();
    const b = await makeBeneficiary(u);
    await makeRule(u, { priority: 1, fixed: 40_000n, beneficiaryId: b });
    const res = await recordPayIn(db, { userId: u, amount: 100_000n, providerReference: `chg_${u}` });
    if (res.split?.status !== "completed") throw new Error("expected a completed run");
    return { u, payoutId: res.split.payoutIds[0]! };
  }

  it("settles on success and moves money out of in-flight", async () => {
    const { u, payoutId } = await setup();
    const provider = new FakeProvider();
    provider.nextStatus = "success";
    expect(await sendPayout(db, provider, payoutId)).toBe("success");
    const b = await userBalances(db, u);
    expect(b.inFlight).toBe(0n);
    expect(b.collection).toBe(60_000n);
    expect(await ledgerTotal()).toBe(0n);
  });

  it("returns money to the spend balance when a transfer fails, and ignores a later replay", async () => {
    const { u, payoutId } = await setup();
    const provider = new FakeProvider();
    await sendPayout(db, provider, payoutId); // pending at provider
    const ref = (await db.query.payouts.findFirst({ where: eq(payouts.id, payoutId) }))!.reference;
    expect(await applyTransferOutcome(db, ref, "failed")).toBe("applied");
    expect(await applyTransferOutcome(db, ref, "failed")).toBe("ignored");
    expect(await applyTransferOutcome(db, ref, "success")).toBe("ignored"); // can't go backwards
    const b = await userBalances(db, u);
    expect(b.collection).toBe(100_000n);
    expect(b.inFlight).toBe(0n);
  });

  it("handles a reversal after success", async () => {
    const { u, payoutId } = await setup();
    const provider = new FakeProvider();
    provider.nextStatus = "success";
    await sendPayout(db, provider, payoutId);
    const ref = (await db.query.payouts.findFirst({ where: eq(payouts.id, payoutId) }))!.reference;
    expect(await applyTransferOutcome(db, ref, "reversed")).toBe("applied");
    expect((await userBalances(db, u)).collection).toBe(100_000n);
    expect(await ledgerTotal()).toBe(0n);
  });

  it("never pays twice: double send, and a network error followed by the sweep reuse one reference", async () => {
    const { payoutId } = await setup();
    const provider = new FakeProvider();
    provider.failNextCall = true;
    expect(await sendPayout(db, provider, payoutId)).toBe("pending"); // timed out, state stays "sending"
    expect(await sendPayout(db, provider, payoutId)).toBe("skipped"); // second click can't claim it
    // Sweep: provider never saw it -> requeue -> resend with the same reference.
    const s = await sweepPayouts(db, provider, { staleAfterMs: -1 });
    expect(s.requeued).toBe(1);
    expect(provider.transfers.size).toBe(1);
    // Another sweep after the transfer exists: verify picks up the outcome, no new transfer.
    provider.transfers.forEach((t) => (t.status = "success"));
    await sweepPayouts(db, provider, { staleAfterMs: -1 });
    expect(provider.transfers.size).toBe(1);
    expect((await db.query.payouts.findFirst({ where: eq(payouts.id, payoutId) }))!.status).toBe("success");
  });
});
