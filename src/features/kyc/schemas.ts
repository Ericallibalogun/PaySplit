import { z } from "zod";

export const profileBasicsSchema = z.object({
  country: z.string().min(2, "Choose your country"),
  phone: z.string().regex(/^[789][01]\d{8}$/, "Enter a valid Nigerian mobile number, e.g. 803 456 7890"),
});

export const bvnSchema = z.object({ bvn: z.string().regex(/^\d{11}$/, "BVN is 11 digits") });
export const ninSchema = z.object({ nin: z.string().regex(/^\d{11}$/, "NIN is 11 digits") });
