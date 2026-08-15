"use client";

import { useActionState } from "react";
import Link from "next/link";

import { requestPasswordReset, type AuthState } from "@/actions/auth";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AuthState = { ok: false };

export default function ForgotPasswordPage() {
  const [state, formAction] = useActionState(requestPasswordReset, initialState);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Enter the email address on your KOBAEC account and we will send a reset link.
      </p>

      {state.message && (
        <Alert variant={state.ok ? "success" : "destructive"} className="mt-5">
          {state.message}
        </Alert>
      )}

      {!state.ok && (
        <form action={formAction} className="mt-6 space-y-4" noValidate>
          <Field label="Email address" htmlFor="email" required error={state.errors?.email}>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              autoFocus
            />
          </Field>

          <SubmitButton className="w-full" size="lg" pendingLabel="Sending link…">
            Send reset link
          </SubmitButton>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
