"use server";

// KYC server actions. Live: Youverify or Dojah (BVN/NIN lookup, then selfie match against the ID photo),
// then a Paystack dedicated virtual account. Demo mode (no keys): canned responses.
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/form";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { KycProviderError, kycProvider } from "@/server/kyc/provider";
import { completeLiveness, provisionVirtualAccount, startIdCheck, submitIdDocument } from "@/server/kyc/kyc";
import { bvnSchema, ninSchema, profileBasicsSchema } from "./schemas";

const wait = (ms = 900) => new Promise((r) => setTimeout(r, ms));
const live = async () => isBackendConfigured() && (await kycProvider()) !== null;

type Method = "bvn" | "nin";

function validId(method: Method, value: string) {
  return method === "bvn" ? bvnSchema.safeParse({ bvn: value }) : ninSchema.safeParse({ nin: value });
}

function providerMessage(e: unknown, method: Method) {
  if (e instanceof KycProviderError && e.kind === "not_found") {
    return `We couldn't find a record for this ${method.toUpperCase()}. Check the number and try again.`;
  }
  console.error("[kyc] provider error", e instanceof KycProviderError ? { status: e.status, kind: e.kind, message: e.message } : e);
  if (e instanceof KycProviderError && e.kind === "rejected") {
    return `We couldn't check this ${method.toUpperCase()} right now. Make sure your first and last name in Settings match your ID, then try again.`;
  }
  return "The verification service is unavailable right now. Try again in a few minutes.";
}

export async function saveProfileBasics(input: { country: string; phone: string }): Promise<FormState> {
  const parsed = profileBasicsSchema.safeParse({ ...input, phone: input.phone.replace(/\D/g, "").replace(/^(234|0)/, "") });
  if (!parsed.success) return { status: "error", fieldErrors: { phone: parsed.error.issues[0]!.message } };
  if (!isBackendConfigured()) {
    await wait(400);
    return { status: "success" };
  }
  const userId = await requireUserId();
  await getDb().update(users).set({ country: parsed.data.country, phone: `+234${parsed.data.phone}` }).where(eq(users.id, userId));
  return { status: "success" };
}

/** Looks the ID up. `otp` tells the wizard whether to show the phone-code step (demo only). */
export async function lookupIdentity(input: { method: Method; value: string }): Promise<FormState<{ maskedPhone: string; otp: boolean }>> {
  const parsed = validId(input.method, input.value);
  if (!parsed.success) return { status: "error", fieldErrors: { id: parsed.error.issues[0]!.message } };
  if (!(await live())) {
    await wait();
    // Demo values: BVN 22222222222, NIN 70123456789. Anything starting 000 fails.
    if (input.value.startsWith("000")) {
      return { status: "error", message: `We couldn't find a record for this ${input.method.toUpperCase()}. Check the number and try again.` };
    }
    return { status: "success", data: { maskedPhone: "*******78", otp: true } };
  }
  const userId = await requireUserId();
  try {
    const r = await startIdCheck(getDb(), userId, input.method, input.value);
    return { status: "success", data: { ...r, otp: false } };
  } catch (e) {
    return { status: "error", message: providerMessage(e, input.method) };
  }
}

export async function confirmIdentityOtp(code: string): Promise<FormState> {
  await wait(600);
  if (!/^\d{6}$/.test(code) || code === "000000") return { status: "error", message: "That code is invalid or has expired." };
  return { status: "success" };
}

export async function submitDocument(input: { kind: "passport" | "drivers_license"; fileName: string }): Promise<FormState> {
  if (!input.fileName) return { status: "error", message: "Upload a document" };
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success" };
  }
  const userId = await requireUserId();
  await submitIdDocument(getDb(), userId, input.kind);
  return { status: "success", message: "Submitted for review" };
}

const MAX_SELFIE_BYTES = 1_500_000;

export async function submitLiveness(input: { imageDataUrl: string | null; method?: Method; value?: string }): Promise<FormState<{ accountNumber?: string }>> {
  if (!(await live())) {
    await wait(1500);
    // Demo: no camera frame still passes so the screens work without a webcam.
    return { status: "success" };
  }
  const { method, value, imageDataUrl } = input;
  if (!method || !value || !validId(method, value).success) {
    return { status: "error", message: "Verify your BVN or NIN first, then take the selfie." };
  }
  const selfie = imageDataUrl?.replace(/^data:image\/\w+;base64,/, "");
  if (!selfie) return { status: "error", message: "Allow camera access and take a clear selfie to continue." };
  if (selfie.length > MAX_SELFIE_BYTES) return { status: "error", message: "That image is too large. Retake the selfie." };

  const userId = await requireUserId();
  const db = getDb();
  let outcome;
  try {
    outcome = await completeLiveness(db, userId, method, value, selfie);
  } catch (e) {
    return { status: "error", message: providerMessage(e, method) };
  }
  if (outcome.status === "rejected") {
    return {
      status: "error",
      message:
        outcome.reason === "name_mismatch"
          ? `The name on this ${method.toUpperCase()} doesn't match your PaySplit profile. Update your name in Settings or use your own ID.`
          : "We couldn't confirm it's you. Move to better light, remove glasses and try again.",
    };
  }
  revalidatePath("/", "layout");
  try {
    const va = await provisionVirtualAccount(db, userId);
    return { status: "success", data: { accountNumber: va.accountNumber } };
  } catch (e) {
    console.error("[kyc] virtual account provisioning failed", e instanceof Error ? e.message : e);
    return { status: "success", message: "You're verified. We're still opening your salary account; it will appear on your dashboard shortly." };
  }
}

/** Retries opening the virtual account for a verified user (e.g. after a Paystack outage). */
export async function openVirtualAccount(): Promise<FormState> {
  if (!isBackendConfigured()) return { status: "success" };
  const userId = await requireUserId();
  try {
    await provisionVirtualAccount(getDb(), userId);
    revalidatePath("/", "layout");
    return { status: "success" };
  } catch (e) {
    return { status: "error", message: e instanceof Error && e.message.startsWith("KYC") ? "Complete identity verification first." : "We couldn't open your account yet. Try again shortly." };
  }
}
