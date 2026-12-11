// Pure split engine: pay-in + rules -> allocations + remainder. No I/O, no floats.
//
// Rules (see docs/architecture.md):
// - Rules run in priority order (1 first; ties broken by creation order).
// - A percentage rule takes bps of the GROSS pay-in, floored to the kobo.
// - A fixed rule takes its exact amount.
// - A rule that no longer fits what is left is skipped (never part-paid) and reported.
// - Beneficiary rules are skipped when the user is not KYC-verified.
// - Whatever is left, including stray kobo from flooring, is the remainder (spend balance).
// Invariant: sum(allocated amounts) + remainder === available, every amount >= 0.

export type EngineRule = {
  id: string;
  name: string;
  priority: number;
  createdAt: Date;
  value: { kind: "fixed"; amount: bigint } | { kind: "percentage"; bps: number };
  destination: { type: "wallet"; walletId: string } | { type: "beneficiary"; beneficiaryId: string };
};

export type AllocationOutcome = "allocated" | "skipped_insufficient" | "skipped_kyc";

export type Allocation = {
  rule: EngineRule;
  /** Amount the rule asked for. */
  wanted: bigint;
  /** Amount actually allocated (0 when skipped). */
  amount: bigint;
  outcome: AllocationOutcome;
};

export type AllocationResult = {
  allocations: Allocation[];
  allocated: bigint;
  remainder: bigint;
};

export function ruleWants(rule: EngineRule, gross: bigint): bigint {
  if (rule.value.kind === "fixed") return rule.value.amount;
  return (gross * BigInt(rule.value.bps)) / 10000n; // bigint division floors for non-negative values
}

export function sortRules(rules: EngineRule[]): EngineRule[] {
  return [...rules].sort((a, b) => a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
}

/**
 * @param gross the pay-in that percentages are computed from
 * @param available money in the collection account that the run may move (usually >= gross)
 */
export function allocate(input: { gross: bigint; available: bigint; rules: EngineRule[]; kycVerified: boolean }): AllocationResult {
  const { gross, available, kycVerified } = input;
  if (gross < 0n || available < 0n) throw new Error("gross and available must be non-negative");
  for (const r of input.rules) {
    if (r.value.kind === "fixed" && r.value.amount <= 0n) throw new Error(`rule ${r.id}: fixed amount must be positive`);
    if (r.value.kind === "percentage" && (!Number.isInteger(r.value.bps) || r.value.bps < 1 || r.value.bps > 10000))
      throw new Error(`rule ${r.id}: bps must be an integer from 1 to 10000`);
  }

  let left = available;
  const allocations: Allocation[] = [];
  for (const rule of sortRules(input.rules)) {
    const wanted = ruleWants(rule, gross);
    if (rule.destination.type === "beneficiary" && !kycVerified) {
      allocations.push({ rule, wanted, amount: 0n, outcome: "skipped_kyc" });
    } else if (wanted === 0n || wanted > left) {
      allocations.push({ rule, wanted, amount: 0n, outcome: "skipped_insufficient" });
    } else {
      left -= wanted;
      allocations.push({ rule, wanted, amount: wanted, outcome: "allocated" });
    }
  }
  return { allocations, allocated: available - left, remainder: left };
}

/** Pay cycle key: the Africa/Lagos calendar month, e.g. "2026-12". */
export function cycleKeyFor(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit" }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}
