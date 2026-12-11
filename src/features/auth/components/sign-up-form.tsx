"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { AuthModal } from "@/components/layout/auth-modal";
import type { FormState } from "@/lib/form";
import { signUp } from "../actions";

export function SignUpForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, { status: "idle" });
  const err = state.status === "error" ? state.fieldErrors ?? {} : {};
  return (
    <AuthModal
      title="Create an account"
      subtitle="Enter your details to create your PaySplit account"
      footer={
        <>
          <Button type="submit" form="sign-up" block loading={pending}>
            Confirm
          </Button>
          <p className="mt-4 text-center text-sm text-gray-700">
            Already have an account?{" "}
            <Link href="/sign-in" className="font-medium text-brand-500 underline underline-offset-2">
              Sign in
            </Link>
          </p>
        </>
      }
    >
      <form id="sign-up" action={action} className="space-y-4" noValidate>
        {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First Name" name="firstName" placeholder="Enter first name" autoComplete="given-name" error={err.firstName} required />
          <Input label="Last Name" name="lastName" placeholder="Enter last name" autoComplete="family-name" error={err.lastName} required />
        </div>
        <Input label="Email" name="email" type="email" placeholder="Enter your email" autoComplete="email" error={err.email} required />
        <Input
          label="Password"
          name="password"
          type="password"
          placeholder="Create a password"
          autoComplete="new-password"
          error={err.password}
          hint="At least 8 characters, with an uppercase letter and a number."
          required
        />
      </form>
    </AuthModal>
  );
}
