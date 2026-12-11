import { z } from "zod";

export const ruleSchema = z
  .object({
    name: z.string().trim().min(2, "Give the rule a name").max(40),
    priority: z.number().int().min(1).max(20),
    destinationType: z.enum(["wallet", "beneficiary"]),
    destinationId: z.string().min(1, "Choose where the money goes"),
    valueKind: z.enum(["fixed", "percentage"]),
    amount: z.number().int().nonnegative().nullable(), // kobo, for fixed
    bps: z.number().int().nullable(), // basis points, for percentage
  })
  .superRefine((v, ctx) => {
    if (v.valueKind === "fixed" && (!v.amount || v.amount <= 0)) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount above ₦0" });
    if (v.valueKind === "percentage" && (!v.bps || v.bps <= 0 || v.bps > 10000)) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter a percentage between 0.01 and 100" });
  });

export type RuleInput = z.input<typeof ruleSchema>;
