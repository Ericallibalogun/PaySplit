import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { kycChecks, users, virtualAccounts } from "@/server/db/schema";
import { completeLiveness, namesMatch, provisionVirtualAccount, startIdCheck } from "@/server/kyc/kyc";
import { makeUser, resetDb, testDb } from "./helpers";

const db = testDb();
beforeEach(async () => {
  await resetDb();
  process.env.DOJAH_APP_ID = "app";
  process.env.DOJAH_SECRET_KEY = "test_sk";
  process.env.DOJAH_BASE_URL = "https://sandbox.dojah.io";
  process.env.PAYSTACK_SECRET_KEY = "sk_test_x";
});
afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  await (db.$client as unknown as { end: () => Promise<void> }).end();
});

/** Stubs fetch by URL path. Each handler returns [status, json]. */
function stubFetch(routes: Record<string, (body: unknown) => [number, unknown]>) {
  const calls: { path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ path: url.pathname, body });
    const h = routes[url.pathname];
    if (!h) throw new Error(`unexpected fetch ${url.pathname}`);
    const [status, json] = h(body);
    return new Response(JSON.stringify(json), { status, headers: { "content-type": "application/json" } });
  });
  return calls;
}

const selfie = (match: boolean, first = "Test", last = "User") => () =>
  [200, { entity: { first_name: first, last_name: last, selfie_verification: { match, confidence_value: match ? 99 : 12 } } }] as [number, unknown];

describe("kyc", () => {
  it("name check is loose but not empty", () => {
    expect(namesMatch({ firstName: "Ada", lastName: "Obi" }, { firstName: "ADA", lastName: "Nwosu" })).toBe(true);
    expect(namesMatch({ firstName: "Ada", lastName: "Obi" }, { firstName: "John", lastName: "Doe" })).toBe(false);
    expect(namesMatch({ firstName: "", lastName: "" }, { firstName: "", lastName: "" })).toBe(false);
  });

  it("lookup stores only the last 4 digits and marks KYC pending", async () => {
    const userId = await makeUser({ kyc: false });
    stubFetch({ "/api/v1/kyc/bvn/full": () => [200, { entity: { first_name: "Test", last_name: "User", phone_number1: "08031234578" } }] });
    const r = await startIdCheck(db, userId, "bvn", "22222222222");
    expect(r.maskedPhone).toBe("*******78");
    const checks = await db.select().from(kycChecks).where(eq(kycChecks.userId, userId));
    expect(checks).toHaveLength(1);
    expect(checks[0]!.idLast4).toBe("2222");
    expect(JSON.stringify(checks[0])).not.toContain("22222222222");
    const u = await db.query.users.findFirst({ where: eq(users.id, userId) });
    expect(u?.kycStatus).toBe("pending");
  });

  it("selfie match approves the user; a miss rejects without approving", async () => {
    const userId = await makeUser({ kyc: false });
    stubFetch({ "/api/v1/kyc/nin/verify": selfie(false) });
    expect(await completeLiveness(db, userId, "nin", "70123456789", "aGk=")).toEqual({ status: "rejected", reason: "no_match" });
    expect((await db.query.users.findFirst({ where: eq(users.id, userId) }))?.kycStatus).toBe("not_started");

    const calls = stubFetch({ "/api/v1/kyc/nin/verify": selfie(true) });
    expect(await completeLiveness(db, userId, "nin", "70123456789", "aGk=")).toEqual({ status: "approved" });
    expect(calls[0]!.body).toMatchObject({ nin: "70123456789", selfie_image: "aGk=" });
    const u = await db.query.users.findFirst({ where: eq(users.id, userId) });
    expect(u).toMatchObject({ kycStatus: "approved", kycTier: 2 });
  });

  it("against live Dojah a different name on the ID is rejected", async () => {
    process.env.DOJAH_BASE_URL = "https://api.dojah.io";
    const userId = await makeUser({ kyc: false });
    stubFetch({ "/api/v1/kyc/bvn/verify": selfie(true, "John", "Doe") });
    expect(await completeLiveness(db, userId, "bvn", "22222222222", "aGk=")).toEqual({ status: "rejected", reason: "name_mismatch" });
  });

  it("opens the virtual account once, and only after approval", async () => {
    const pending = await makeUser({ kyc: false });
    await expect(provisionVirtualAccount(db, pending)).rejects.toThrow(/KYC/);

    const userId = await makeUser();
    const calls = stubFetch({
      "/customer": () => [200, { status: true, data: { id: 1, customer_code: "CUS_abc" } }],
      "/dedicated_account": () => [200, { status: true, data: { id: 9, account_name: "PAYSPLIT/TEST USER", account_number: "9930000001", bank: { name: "Test Bank", slug: "test-bank" } } }],
    });
    const va = await provisionVirtualAccount(db, userId);
    expect(va).toMatchObject({ accountNumber: "9930000001", customerCode: "CUS_abc", bankName: "Test Bank" });
    expect(calls.find((c) => c.path === "/dedicated_account")?.body).toMatchObject({ customer: "CUS_abc", preferred_bank: "test-bank" });

    await provisionVirtualAccount(db, userId);
    expect(calls).toHaveLength(2);
    expect(await db.select().from(virtualAccounts).where(eq(virtualAccounts.userId, userId))).toHaveLength(1);
  });
});
