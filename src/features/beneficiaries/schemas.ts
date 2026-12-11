import { z } from "zod";

export const beneficiarySchema = z.object({
  bankCode: z.string().min(3, "Choose a bank"),
  accountNumber: z.string().regex(/^\d{10}$/, "Account number is 10 digits"),
  accountName: z.string().min(2, "We need to confirm the account name first"),
  category: z.enum(["family", "bills", "loan", "charity", "business", "other"]),
  narration: z.string().max(60, "Keep it under 60 characters").optional(),
});

export type BeneficiaryInput = z.input<typeof beneficiarySchema>;
