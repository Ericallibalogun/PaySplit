"use server";

// Settings mutations: profile and income (Postgres), password (Supabase Auth), notification prefs.
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { fieldErrorsFrom, type FormState } from "@/lib/form";
import type { NotificationPrefs } from "@/lib/types";
import { requireUserId } from "@/server/auth/session";
import { isBackendConfigured, supabaseServer } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { changePasswordSchema, incomeSchema, profileSchema } from "./schemas";

const wait = (ms = 500) => new Promise((r) => setTimeout(r, ms));

export async function saveIncome(input: { employer: string; monthlySalary: number | null; payday: number }): Promise<FormState> {
  const parsed = incomeSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success" };
  }
  const userId = await requireUserId();
  await getDb().update(users).set({ employer: parsed.data.employer, monthlySalary: BigInt(parsed.data.monthlySalary), payday: parsed.data.payday }).where(eq(users.id, userId));
  revalidatePath("/", "layout");
  return { status: "success" };
}

export async function saveProfile(input: { firstName: string; lastName: string; phone: string }): Promise<FormState> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isBackendConfigured()) {
    await wait();
    return { status: "success", message: "Profile updated" };
  }
  const userId = await requireUserId();
  await getDb().update(users).set(parsed.data).where(eq(users.id, userId));
  revalidatePath("/", "layout");
  return { status: "success", message: "Profile updated" };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (!isBackendConfigured()) {
    await wait();
    if (parsed.data.current === "wrong") return { status: "error", fieldErrors: { current: "Your current password is incorrect" } };
    return { status: "success", message: "Password changed" };
  }
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user?.email) return { status: "error", message: "Please sign in again." };
  // Re-check the current password before changing it.
  const check = await sb.auth.signInWithPassword({ email: data.user.email, password: parsed.data.current });
  if (check.error) return { status: "error", fieldErrors: { current: "Your current password is incorrect" } };
  const { error } = await sb.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", fieldErrors: { password: error.message } };
  await sb.auth.signOut({ scope: "others" });
  return { status: "success", message: "Password changed" };
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait(300);
    return prefs ? { status: "success" } : { status: "error" };
  }
  const userId = await requireUserId();
  // Security alerts can't be turned off.
  const safe = Object.fromEntries(Object.entries(prefs).map(([ch, ev]) => [ch, { ...ev, security: true }])) as NotificationPrefs;
  await getDb().update(users).set({ notificationPrefs: safe }).where(eq(users.id, userId));
  return { status: "success" };
}

export async function signOutDevice(id: string | "all"): Promise<FormState> {
  if (!isBackendConfigured()) {
    await wait();
    return id ? { status: "success" } : { status: "error" };
  }
  // Supabase can sign out all other sessions; it doesn't expose per-device sessions.
  const sb = await supabaseServer();
  const { error } = await sb.auth.signOut({ scope: "others" });
  return error ? { status: "error", message: error.message } : { status: "success" };
}
