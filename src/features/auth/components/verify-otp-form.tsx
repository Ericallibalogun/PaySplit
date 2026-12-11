"use client";

import { useActionState, useState, useTransition } from "react";
import { Alert, Button, OtpInput } from "@/components/ui";
import { AuthModal } from "@/components/layout/auth-modal";
import type { FormState } from "@/lib/form";
import { resendOtp, verifyOtp } from "../actions";
import { WelcomeCard } from "./welcome-card";

export function VerifyOtpForm({ email, firstName }: { email: string; firstName?: string }) {
  const [code, setCode] = useState("");
  const [state, action, pending] = useActionState<FormState, FormData>(verifyOtp, { status: "idle" });
  const [resent, setResent] = useState<string | null>(null);
  const [resending, startResend] = useTransition();

  if (state.status === "success") return <WelcomeCard firstName={firstName} />;

  return (
    <AuthModal
      title="Please check your email"
      subtitle={
        <>
          We&apos;ve sent a code to <span className="font-medium text-ink">{email}</span>
        </>
      }
      closeHref="/sign-up"
    >
      <form action={action} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <OtpInput value={code} onChange={setCode} name="code" invalid={state.status === "error"} />
        {state.status === "error" ? <Alert tone="error">{state.message}</Alert> : null}
        {resent ? <Alert tone="success">{resent}</Alert> : null}
        <p className="text-center text-sm text-gray-700">
          Didn&apos;t get a code?{" "}
          <button
            type="button"
            disabled={resending}
            className="underline underline-offset-2 hover:text-ink disabled:opacity-50"
            onClick={() =>
              startResend(async () => {
                const r = await resendOtp(email);
                setResent(r.status === "success" ? r.message ?? null : null);
              })
            }
          >
            {resending ? "Sending…" : "Click to resend."}
          </button>
        </p>
        <Button type="submit" block loading={pending} disabled={code.length !== 6}>
          Verify email
        </Button>
      </form>
    </AuthModal>
  );
}
