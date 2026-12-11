import { describe, expect, it } from "vitest";
import { allocate, cycleKeyFor, type EngineRule } from "@/server/split-engine/allocate";

let n = 0;
const at = new Date("2026-06-01T00:00:00Z");
function pct(bps: number, priority = ++n, dest: "wallet" | "beneficiary" = "wallet"): EngineRule {
  return { id: `r${n}`, name: `pct ${bps}`, priority, createdAt: at, value: { kind: "percentage", bps }, destination: dest === "wallet" ? { type: "wallet", walletId: "w" } : { type: "beneficiary", beneficiaryId: "b" } };
}
function fixed(amount: bigint, priority = ++n, dest: "wallet" | "beneficiary" = "wallet"): EngineRule {
  return { id: `r${n}`, name: `fixed ${amount}`, priority, createdAt: at, value: { kind: "fixed", amount }, destination: dest === "wallet" ? { type: "wallet", walletId: "w" } : { type: "beneficiary", beneficiaryId: "b" } };
}

describe("allocate", () => {
  it("takes percentages of gross and fixed amounts, leaving the rest as remainder", () => {
    const r = allocate({ gross: 65_000_000n, available: 65_000_000n, kycVerified: true, rules: [pct(2000, 1), fixed(8_000_000n, 2), pct(1000, 3)] });
    expect(r.allocations.map((a) => a.amount)).toEqual([13_000_000n, 8_000_000n, 6_500_000n]);
    expect(r.allocated).toBe(27_500_000n);
    expect(r.remainder).toBe(37_500_000n);
  });

  it("floors percentages to the kobo and keeps the stray kobo in the remainder", () => {
    const r = allocate({ gross: 10_001n, available: 10_001n, kycVerified: true, rules: [pct(3333), pct(3333), pct(3333)] });
    expect(r.allocations.map((a) => a.amount)).toEqual([3333n, 3333n, 3333n]);
    expect(r.remainder).toBe(2n);
  });

  it("runs rules in priority order and skips (never part-pays) a rule that no longer fits", () => {
    const r = allocate({ gross: 100_000n, available: 100_000n, kycVerified: true, rules: [fixed(30_000n, 3), fixed(80_000n, 1), fixed(10_000n, 2)] });
    expect(r.allocations.map((a) => [a.rule.priority, a.outcome, a.amount])).toEqual([
      [1, "allocated", 80_000n],
      [2, "allocated", 10_000n],
      [3, "skipped_insufficient", 0n],
    ]);
    expect(r.remainder).toBe(10_000n);
  });

  it("skips beneficiary rules when the user is not KYC-verified", () => {
    const r = allocate({ gross: 100_000n, available: 100_000n, kycVerified: false, rules: [fixed(10_000n, 1, "beneficiary"), fixed(20_000n, 2, "wallet")] });
    expect(r.allocations.map((a) => a.outcome)).toEqual(["skipped_kyc", "allocated"]);
    expect(r.remainder).toBe(80_000n);
  });

  it("handles a zero pay-in and no rules", () => {
    expect(allocate({ gross: 0n, available: 0n, kycVerified: true, rules: [pct(5000)] })).toMatchObject({ allocated: 0n, remainder: 0n });
    expect(allocate({ gross: 500n, available: 500n, kycVerified: true, rules: [] })).toMatchObject({ allocated: 0n, remainder: 500n });
  });

  it("rejects invalid rules", () => {
    expect(() => allocate({ gross: 1n, available: 1n, kycVerified: true, rules: [pct(0)] })).toThrow();
    expect(() => allocate({ gross: 1n, available: 1n, kycVerified: true, rules: [pct(10001)] })).toThrow();
    expect(() => allocate({ gross: 1n, available: 1n, kycVerified: true, rules: [fixed(0n)] })).toThrow();
  });

  it("property: allocations + remainder always equal what was available, nothing negative", () => {
    let seed = 42;
    const rand = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % max;
    };
    for (let i = 0; i < 5000; i++) {
      const gross = BigInt(rand(2_000_000_000));
      const available = gross + BigInt(rand(3) === 0 ? rand(1_000_000) : 0);
      const rules = Array.from({ length: rand(8) }, () =>
        rand(2) ? pct(1 + rand(10000), 1 + rand(5), rand(3) ? "wallet" : "beneficiary") : fixed(BigInt(1 + rand(500_000_000)), 1 + rand(5), rand(3) ? "wallet" : "beneficiary"),
      );
      const kycVerified = rand(4) !== 0;
      const r = allocate({ gross, available, rules, kycVerified });
      const sum = r.allocations.reduce((s, a) => s + a.amount, 0n);
      expect(sum + r.remainder).toBe(available);
      expect(r.remainder >= 0n).toBe(true);
      for (const a of r.allocations) {
        expect(a.amount === 0n || a.amount === a.wanted).toBe(true);
        if (!kycVerified && a.rule.destination.type === "beneficiary") expect(a.amount).toBe(0n);
      }
    }
  });
});

describe("cycleKeyFor", () => {
  it("uses the Lagos calendar month", () => {
    expect(cycleKeyFor(new Date("2026-12-25T06:00:00Z"))).toBe("2026-12");
    expect(cycleKeyFor(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12"); // 00:30 on 1 Dec in Lagos
  });
});
