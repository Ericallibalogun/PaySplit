import { z } from "zod";

export const walletSchema = z
  .object({
    name: z.string().trim().min(2, "Give your wallet a name").max(40, "Keep it under 40 characters"),
    category: z.enum(["savings", "emergency", "rent", "investment", "travel", "education", "other"]),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    noTarget: z.boolean(),
    target: z.number().int().positive("Enter a target above ₦0").nullable(),
  })
  .refine((v) => v.noTarget || v.target !== null, { path: ["target"], message: "Enter a target amount or tick No Targeted Amount" });

export type WalletInput = z.input<typeof walletSchema>;
