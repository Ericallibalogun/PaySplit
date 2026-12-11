"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { AuthModal } from "@/components/layout/auth-modal";
import type { FormState } from "@/lib/form";
import { signIn } from "../actions";

export function SignInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, { status: "idle" });
  const err = state.status === "error" ? state.fieldErrors ?? {} : {};
  return (
    <AuthModal
      title="Welcome back!"
      subtitle="Please enter your details, to log in to your account"
      footer={
        <>
          <Button type="submit" form="sign-in" block loading={pending}>
            Confirm
          </Button>
          <p className="mt-4 text-center text-sm text-gray-700">
            Don&apos;t have an account?{" "}
            <Link href="/sign-up" className="font-medium text-brand-500 underline underline-offset-2">
              Create One
            </Link>
          </p>
        </>
      }
    >
      <form id="sign-in" action={action} className="space-y-4" noValidate>
        {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Input label="Email" name="email" type="email" placeholder="Enter your email" autoComplete="email" error={err.email} required />
        <Input label="Password" name="password" type="password" placeholder="••••••" autoComplete="current-password" error={err.password} required />
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-gray-800">
            <input type="checkbox" name="remember" className="size-4 rounded border-gray-300 accent-brand-500" />
            Remember for 30 days
          </label>
          <Link href="/forgot-password" className="text-brand-500 hover:underline">
            Forgot password
          </Link>
        </div>
      </form>
    </AuthModal>
  );
}
