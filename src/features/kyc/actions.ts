"use server";

// KYC server actions (mock). Backend: Dojah sandbox — BVN/NIN lookup, OTP to BVN phone, liveness via EasyOnboard widget.
import type { FormState } from "@/lib/form";
import { bvnSchema, ninSchema, profileBasicsSchema } from "./schemas";

const wait = (ms = 900) => new Promise((r) => setTimeout(r, ms));

export async function saveProfileBasics(input: { country: string; phone: string }): Promise<FormState> {
  const parsed = profileBasicsSchema.safeParse({ ...input, phone: input.phone.replace(/\D/g, "").replace(/^0/, "") });
  if (!parsed.success) return { status: "error", fieldErrors: { phone: parsed.error.issues[0]!.message } };
  await wait(400);
  return { status: "success" };
}

export async function lookupIdentity(input: { method: "bvn" | "nin"; value: string }): Promise<FormState<{ maskedPhone: string }>> {
  const parsed = input.method === "bvn" ? bvnSchema.safeParse({ bvn: input.value }) : ninSchema.safeParse({ nin: input.value });
  if (!parsed.success) return { status: "error", fieldErrors: { id: parsed.error.issues[0]!.message } };
  await wait();
  // Sandbox test values: BVN 22222222222, NIN 70123456789. Anything starting 000 fails.
  if (input.value.startsWith("000")) {
    return { status: "error", message: `We couldn't find a record for this ${input.method.toUpperCase()}. Check the number and try again.` };
  }
  return { status: "success", data: { maskedPhone: "*******78" } };
}

export async function confirmIdentityOtp(code: string): Promise<FormState> {
  await wait(600);
  if (!/^\d{6}$/.test(code) || code === "000000") return { status: "error", message: "That code is invalid or has expired." };
  return { status: "success" };
}

export async function submitDocument(input: { kind: "passport" | "drivers_license"; fileName: string }): Promise<FormState> {
  await wait();
  if (!input.fileName) return { status: "error", message: "Upload a document" };
  return { status: "success" };
}

export async function submitLiveness(input: { imageDataUrl: string | null }): Promise<FormState> {
  await wait(1500);
  // Sandbox: no camera frame still passes so the demo works without a webcam.
  void input;
  return { status: "success" };
}
