"use client";

import { useActionState } from "react";
import Link from "next/link";

import { requestPasswordReset, type AuthState } from "@/actions/auth";
import { Field, Notice } from "@/components/kit";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AuthState = { ok: false };

export default function ForgotPasswordPage() {
  const [state, formAction] = useActionState(requestPasswordReset, initialState);

  return (
    <div>
      <h1 className="text-h1 text-ink">Reset your password</h1>
      <p className="mt-1.5 text-small text-ink-muted">
        Enter the email address on your KOBAEC account. If it exists, a reset link will
        be sent.
      </p>

      {state.message && (
        <div className="mt-5">
          <Notice
            tone={state.ok ? "success" : "danger"}
            title={state.ok ? "Request received" : "Check your input"}
          >
            {state.message}
          </Notice>
        </div>
      )}

      {!state.ok && (
        <form action={formAction} className="mt-6 space-y-4" noValidate>
          <Field
            label="Email address"
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            autoFocus
            error={state.errors?.email?.[0]}
          />

          <SubmitButton className="w-full" size="lg" pendingLabel="Sending link…">
            Send reset link
          </SubmitButton>
        </form>
      )}

      <p className="mt-6 border-t border-border pt-4 text-center text-small text-ink-muted">
        <Link
          href="/login"
          className="font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
