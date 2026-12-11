import { z } from "zod";

export const incomeSchema = z.object({
  employer: z.string().trim().min(2, "Enter your employer's name"),
  monthlySalary: z.number().int().positive("Enter your monthly salary"),
  payday: z.number().int().min(1).max(31),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: z.string().min(8, "Use at least 8 characters").regex(/[A-Z]/, "Add an uppercase letter").regex(/[0-9]/, "Add a number"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });

export const profileSchema = z.object({
  firstName: z.string().trim().min(2),
  lastName: z.string().trim().min(2),
  phone: z.string().regex(/^\+?\d{10,14}$/, "Enter a valid phone number"),
});
