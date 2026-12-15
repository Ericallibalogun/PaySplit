import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { kycChecks, users, virtualAccounts } from "@/server/db/schema";
import { completeLiveness, namesMatch, provisionVirtualAccount, simulatedAccountNumber, startIdCheck } from "@/server/kyc/kyc";
import { makeUser, resetDb, testDb } from "./helpers";

const db = testDb();
beforeEach(async () => {
  await resetDb();
  process.env.DOJAH_APP_ID = "app";
  process.env.DOJAH_SECRET_KEY = "test_sk";
  process.env.DOJAH_BASE_URL = "https://sandbox.dojah.io";
  process.env.PAYSTACK_SECRET_KEY = "sk_test_x";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.YOUVERIFY_SECRET_KEY;
  delete process.env.DIDIT_API_KEY;
  delete process.env.KYC_PROVIDER;
});
afterAll(async () => {
  await (db.$client as unknown as { end: () => Promise<void> }).end();
});

/** Stubs fetch by URL path. Each handler returns [status, json]. */
function stubFetch(routes: Record<string, (body: unknown) => [number, unknown]>) {
  const calls: { path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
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

  it("falls back to a checkout-funded test account when Paystack hasn't enabled Dedicated NUBAN", async () => {
    const userId = await makeUser();
    stubFetch({
      "/customer": () => [200, { status: true, data: { id: 1, customer_code: "CUS_nodva" } }],
      "/dedicated_account": () => [403, { status: false, message: "Dedicated NUBAN is not available for your business" }],
    });
    const va = await provisionVirtualAccount(db, userId);
    expect(va).toMatchObject({ provider: "paystack_checkout", customerCode: "CUS_nodva", accountNumber: simulatedAccountNumber(userId) });
    expect(va.accountNumber).toMatch(/^99\d{8}$/);
  });

  it("does not hide other Paystack errors behind the fallback", async () => {
    const userId = await makeUser();
    stubFetch({
      "/customer": () => [200, { status: true, data: { id: 1, customer_code: "CUS_err" } }],
      "/dedicated_account": () => [500, { status: false, message: "Internal error" }],
    });
    await expect(provisionVirtualAccount(db, userId)).rejects.toThrow(/Internal error/);
  });

  describe("youverify", () => {
    beforeEach(() => {
      process.env.YOUVERIFY_SECRET_KEY = "yv_test";
    });

    it("is preferred when its key is set, and KYC_PROVIDER can force Dojah", async () => {
      const { kycProvider } = await import("@/server/kyc/provider");
      expect((await kycProvider())?.name).toBe("youverify");
      process.env.KYC_PROVIDER = "dojah";
      expect((await kycProvider())?.name).toBe("dojah");
    });

    it("looks up a NIN and matches the selfie in one call", async () => {
      const userId = await makeUser({ kyc: false });
      const calls = stubFetch({
        "/v2/api/identity/ng/nin": (body) => {
          const withSelfie = Boolean((body as { validations?: unknown }).validations);
          return [200, { success: true, data: { status: "found", firstName: "John", lastName: "Doe", mobile: "08012345678", ...(withSelfie ? { validations: { selfie: { selfieVerification: { match: true, confidenceLevel: 96 } } } } : {}) } }];
        },
      });
      expect(await startIdCheck(db, userId, "nin", "12345678901")).toEqual({ maskedPhone: "*******78" });
      expect(await completeLiveness(db, userId, "nin", "12345678901", "aGk=")).toEqual({ status: "approved" });
      expect(calls[0]!.body).toMatchObject({ id: "12345678901", isSubjectConsent: true });
      expect(calls[1]!.body).toMatchObject({ validations: { selfie: { image: "data:image/jpeg;base64,aGk=" } } });
      const check = (await db.select().from(kycChecks).where(eq(kycChecks.userId, userId))).find((c) => c.method === "liveness");
      expect(check?.result).toMatchObject({ provider: "youverify", match: true, confidence: 96 });
    });

    it("treats not_found as an unknown ID", async () => {
      const userId = await makeUser({ kyc: false });
      stubFetch({ "/v2/api/identity/ng/bvn": () => [200, { success: true, data: { status: "not_found" } }] });
      await expect(startIdCheck(db, userId, "bvn", "00000000000")).rejects.toMatchObject({ status: 404 });
    });
  });

  describe("didit", () => {
    beforeEach(() => {
      process.env.DIDIT_API_KEY = "didit_test";
      process.env.YOUVERIFY_SECRET_KEY = "yv_test";
    });

    const found = (photo?: string) => () =>
      [200, { request_id: "r1", database_validation: { status: "Approved", match_type: "full_match", validations: [{ source_data: { first_name: "Ada", last_name: "Obi", phone_number: "08031234578", ...(photo ? { photo } : {}) } }] } }] as [number, unknown];

    it("is preferred over the others when its key is set", async () => {
      const { kycProvider } = await import("@/server/kyc/provider");
      expect((await kycProvider())?.name).toBe("didit");
    });

    it("validates the BVN, then checks liveness and matches the selfie to the registry photo", async () => {
      const userId = await makeUser({ kyc: false });
      const calls = stubFetch({
        "/v3/database-validation/": found("aWQ="),
        "/v3/passive-liveness/": () => [200, { liveness: { status: "Approved", score: 91 } }],
        "/v3/face-match/": () => [200, { face_match: { status: "Approved", score: 88 } }],
      });
      // BVN needs the selfie, so the lookup step makes no call and the selfie step validates it.
      expect(await startIdCheck(db, userId, "bvn", "22222222222")).toEqual({ maskedPhone: "your registered number" });
      expect(calls).toHaveLength(0);
      expect(await completeLiveness(db, userId, "bvn", "22222222222", "aGk=")).toEqual({ status: "approved" });
      expect(calls.map((c) => c.path)).toEqual(["/v3/database-validation/", "/v3/passive-liveness/", "/v3/face-match/"]);
      const dbForm = calls[0]!.body as FormData;
      expect(dbForm).toBeInstanceOf(FormData);
      expect(Object.fromEntries([...dbForm.entries()].filter(([, v]) => typeof v === "string"))).toEqual({ issuing_state: "NGA", bvn: "22222222222", first_name: "Test", last_name: "User" });
      expect(dbForm.get("selfie")).toBeInstanceOf(Blob);
      const check = (await db.select().from(kycChecks).where(eq(kycChecks.userId, userId))).find((c) => c.method === "liveness");
      expect(check?.result).toMatchObject({ provider: "didit", match: true, confidence: 88 });
    });

    it("rejects a failed liveness check without calling face match", async () => {
      const userId = await makeUser({ kyc: false });
      const calls = stubFetch({
        "/v3/database-validation/": found("aWQ="),
        "/v3/passive-liveness/": () => [200, { liveness: { status: "Declined", score: 12 } }],
      });
      expect(await completeLiveness(db, userId, "nin", "70123456789", "aGk=")).toEqual({ status: "rejected", reason: "no_match" });
      expect(calls[0]!.body).toMatchObject({ services: ["nga_national_id"], national_id: "70123456789", first_name: "Test", last_name: "User" });
      expect(calls.some((c) => c.path === "/v3/face-match/")).toBe(false);
    });

    it("treats a declined database validation as an unknown ID", async () => {
      const userId = await makeUser({ kyc: false });
      stubFetch({ "/v3/database-validation/": () => [200, { database_validation: { status: "Declined", match_type: "no_match" } }] });
      await expect(startIdCheck(db, userId, "nin", "00000000000")).rejects.toMatchObject({ status: 404 });
    });
  });
});
