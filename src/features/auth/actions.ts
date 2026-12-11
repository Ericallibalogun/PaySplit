"use server";

// Auth server actions. UI-first build: these validate input and simulate the backend.
// Backend: swap the bodies for Supabase Auth (signUp + email OTP, signInWithPassword, resetPasswordForEmail).
import { redirect } from "next/navigation";
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { forgotSchema, otpSchema, resetSchema, signInSchema, signUpSchema } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  if (parsed.data.email.startsWith("taken")) {
    return { status: "error", fieldErrors: { email: "An account with this email already exists" } };
  }
  redirect(`/verify-otp?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    remember: form.get("remember") === "on",
  });
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  if (parsed.data.password === "wrong") {
    return { status: "error", message: "That email and password don't match. Check them and try again." };
  }
  redirect("/dashboard");
}

export async function verifyOtp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = otpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", message: "Enter the 6-digit code we sent you." };
  await wait();
  if (parsed.data.code === "000000") return { status: "error", message: "That code is invalid or has expired. Request a new one." };
  return { status: "success" };
}

export async function resendOtp(email: string): Promise<FormState> {
  await wait(400);
  return { status: "success", message: `We sent a new code to ${email}.` };
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  return { status: "success", message: parsed.data.email };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  return { status: "success" };
}
