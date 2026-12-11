"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Button, Input, LinkButton } from "@/components/ui";
import { AuthModal } from "@/components/layout/auth-modal";
import type { FormState } from "@/lib/form";
import { requestPasswordReset } from "../actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, { status: "idle" });
  if (state.status === "success") {
    return (
      <AuthModal
        title="Check your email"
        subtitle={<>If an account exists for <span className="font-medium text-ink">{state.message}</span>, we&apos;ve sent a link to reset your password.</>}
        icon={<span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-500"><MailCheck className="size-6" /></span>}
        closeHref="/sign-in"
      >
        <LinkButton href="/sign-in" block>Back to sign in</LinkButton>
        <p className="mt-3 text-center text-xs text-gray-600">Demo: <Link className="text-brand-500 underline" href="/reset-password">open the reset link</Link></p>
      </AuthModal>
    );
  }
  const err = state.status === "error" ? state.fieldErrors ?? {} : {};
  return (
    <AuthModal title="Forgot password?" subtitle="No worries, we'll send you reset instructions." closeHref="/sign-in">
      <form action={action} className="space-y-4" noValidate>
        <Input label="Email" name="email" type="email" placeholder="Enter your email" autoComplete="email" error={err.email} required />
        <Button type="submit" block loading={pending}>Reset password</Button>
        <p className="text-center text-sm">
          <Link href="/sign-in" className="text-gray-700 hover:text-ink">← Back to sign in</Link>
        </p>
      </form>
    </AuthModal>
  );
}
