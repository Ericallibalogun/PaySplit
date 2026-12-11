"use server";

// Auth server actions: Supabase Auth (email + password, 6-digit email OTP, password reset link).
// Without Supabase env vars they fall back to the demo behaviour so the screens stay reviewable.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import { ensureAppUser } from "@/server/auth/session";
import { isAuthConfigured, isBackendConfigured, supabaseServer } from "@/server/auth/supabase";
import { forgotSchema, otpSchema, resetSchema, signInSchema, signUpSchema } from "./schemas";

const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));
const GENERIC = "Something went wrong on our side. Please try again.";

async function origin() {
  const h = await headers();
  return process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const { email, password, firstName, lastName } = parsed.data;
  if (!isAuthConfigured()) {
    await wait();
    if (email.startsWith("taken")) return { status: "error", fieldErrors: { email: "An account with this email already exists" } };
  } else {
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { first_name: firstName, last_name: lastName } } });
    if (error) {
      if (/registered|exists/i.test(error.message)) return { status: "error", fieldErrors: { email: "An account with this email already exists" } };
      if (/password/i.test(error.message)) return { status: "error", fieldErrors: { password: error.message } };
      return { status: "error", message: GENERIC };
    }
    // Supabase hides existing accounts by returning a user with no identities.
    if (data.user && data.user.identities?.length === 0) return { status: "error", fieldErrors: { email: "An account with this email already exists" } };
  }
  redirect(`/verify-otp?email=${encodeURIComponent(email)}&name=${encodeURIComponent(firstName)}`);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password"), remember: form.get("remember") === "on" });
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isAuthConfigured()) {
    await wait();
    if (parsed.data.password === "wrong") return { status: "error", message: "That email and password don't match. Check them and try again." };
    redirect("/dashboard");
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    if (/not confirmed/i.test(error.message)) redirect(`/verify-otp?email=${encodeURIComponent(parsed.data.email)}`);
    if (/rate|too many/i.test(error.message)) return { status: "error", message: "Too many attempts. Wait a minute and try again." };
    return { status: "error", message: "That email and password don't match. Check them and try again." };
  }
  if (isBackendConfigured()) await ensureAppUser(data.user);
  redirect("/dashboard");
}

export async function verifyOtp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = otpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", message: "Enter the 6-digit code we sent you." };
  if (!isAuthConfigured()) {
    await wait();
    if (parsed.data.code === "000000") return { status: "error", message: "That code is invalid or has expired. Request a new one." };
    return { status: "success" };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: "email" });
  if (error || !data.user) return { status: "error", message: "That code is invalid or has expired. Request a new one." };
  if (isBackendConfigured()) await ensureAppUser(data.user);
  return { status: "success" };
}

export async function resendOtp(email: string): Promise<FormState> {
  if (!isAuthConfigured()) {
    await wait(400);
    return { status: "success", message: `We sent a new code to ${email}.` };
  }
  const sb = await supabaseServer();
  const { error } = await sb.auth.resend({ type: "signup", email });
  if (error) return { status: "error", message: /rate|seconds/i.test(error.message) ? "Please wait a minute before asking for another code." : GENERIC };
  return { status: "success", message: `We sent a new code to ${email}.` };
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isAuthConfigured()) await wait();
  else {
    const sb = await supabaseServer();
    // Same answer whether or not the account exists, so emails can't be probed.
    await sb.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${await origin()}/auth/confirm?next=/reset-password` });
  }
  return { status: "success", message: parsed.data.email };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isAuthConfigured()) {
    await wait();
    return { status: "success" };
  }
  const sb = await supabaseServer();
  const { error } = await sb.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (/session/i.test(error.message)) return { status: "error", message: "This reset link has expired. Request a new one from Forgot password." };
    return { status: "error", fieldErrors: { password: error.message } };
  }
  await sb.auth.signOut();
  return { status: "success" };
}

export async function signOut() {
  if (isAuthConfigured()) await (await supabaseServer()).auth.signOut();
  redirect("/sign-in");
}
