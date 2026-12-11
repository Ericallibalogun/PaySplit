"use client";

import { useActionState } from "react";
import { Button, Input, LinkButton } from "@/components/ui";
import { AuthModal } from "@/components/layout/auth-modal";
import { SuccessBadge } from "@/components/feedback/success-dialog";
import type { FormState } from "@/lib/form";
import { resetPassword } from "../actions";

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword, { status: "idle" });
  if (state.status === "success") {
    return (
      <AuthModal title="Password reset" subtitle="Your password has been changed. You can now sign in." icon={<SuccessBadge />} closeHref="/sign-in">
        <LinkButton href="/sign-in" block>Continue to sign in</LinkButton>
      </AuthModal>
    );
  }
  const err = state.status === "error" ? state.fieldErrors ?? {} : {};
  return (
    <AuthModal title="Set new password" subtitle="Your new password must be different from previous ones." closeHref="/sign-in">
      <form action={action} className="space-y-4" noValidate>
        <Input label="New password" name="password" type="password" autoComplete="new-password" error={err.password} hint="At least 8 characters, with an uppercase letter and a number." />
        <Input label="Confirm password" name="confirm" type="password" autoComplete="new-password" error={err.confirm} />
        <Button type="submit" block loading={pending}>Reset password</Button>
      </form>
    </AuthModal>
  );
}
