"use server";

// Settings mutations (mock). Backend: profiles table, Supabase Auth updateUser, notification_prefs.
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import type { NotificationPrefs } from "@/lib/types";
import { changePasswordSchema, incomeSchema, profileSchema } from "./schemas";

const wait = (ms = 500) => new Promise((r) => setTimeout(r, ms));

export async function saveIncome(input: { employer: string; monthlySalary: number | null; payday: number }): Promise<FormState> {
  const parsed = incomeSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  return { status: "success" };
}

export async function saveProfile(input: { firstName: string; lastName: string; phone: string }): Promise<FormState> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  return { status: "success", message: "Profile updated" };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await wait();
  if (parsed.data.current === "wrong") return { status: "error", fieldErrors: { current: "Your current password is incorrect" } };
  return { status: "success", message: "Password changed" };
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<FormState> {
  await wait(300);
  return prefs ? { status: "success" } : { status: "error" };
}

export async function signOutDevice(id: string | "all"): Promise<FormState> {
  await wait();
  return id ? { status: "success" } : { status: "error" };
}
