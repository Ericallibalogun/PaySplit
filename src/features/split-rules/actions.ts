"use server";

// Split rule mutations (mock). Backend: split_rules table, validated against salary baseline.
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { ruleSchema, type RuleInput } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));

export async function saveRule(input: RuleInput & { id?: string; allocatedBpsExcludingThis?: number; salary?: number }): Promise<FormState<{ id: string }>> {
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const { valueKind, amount, bps } = parsed.data;
  const salary = input.salary ?? 0;
  if (salary > 0) {
    const thisBps = valueKind === "percentage" ? bps! : Math.floor(((amount ?? 0) * 10000) / salary);
    if ((input.allocatedBpsExcludingThis ?? 0) + thisBps > 10000) {
      return { status: "error", fieldErrors: { value: "This would allocate more than 100% of your salary. Lower the value or pause another rule." } };
    }
  }
  await wait();
  return { status: "success", data: { id: input.id ?? `rul_${Date.now()}` } };
}

export async function setRuleStatus(id: string, status: "active" | "paused"): Promise<FormState> {
  await wait(400);
  return id && status ? { status: "success" } : { status: "error", message: "Rule not found" };
}

export async function deleteRule(id: string): Promise<FormState> {
  await wait();
  return id ? { status: "success" } : { status: "error", message: "Rule not found" };
}
