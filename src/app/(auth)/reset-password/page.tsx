"use client";

import { use, useActionState } from "react";
import Link from "next/link";

import { resetPassword, type AuthState } from "@/actions/auth";
import { Field, Notice } from "@/components/kit";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AuthState = { ok: false };

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = use(searchParams);
  const [state, formAction] = useActionState(resetPassword, initialState);

  if (!token) {
    return (
      <div>
        <h1 className="text-h1 text-ink">Reset link missing</h1>
        <div className="mt-5">
          <Notice tone="danger" title="Missing token">
            This page needs a valid reset link. Request a new one from the
            forgot-password page.
          </Notice>
        </div>
        <p className="mt-6 text-center text-small">
          <Link
            href="/forgot-password"
            className="font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            Request a reset link
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-h1 text-ink">Choose a new password</h1>
      <p className="mt-1.5 text-small text-ink-muted">
        At least 10 characters, including an uppercase letter, a lowercase letter and a
        number.
      </p>

      {state.message && (
        <div className="mt-5">
          <Notice tone="danger" title="Could not update password">
            {state.message}
          </Notice>
        </div>
      )}

      <form action={formAction} className="mt-6 space-y-4" noValidate>
        <input type="hidden" name="token" value={token} />

        <Field
          label="New password"
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          autoFocus
          error={state.errors?.password?.[0]}
        />

        <Field
          label="Confirm new password"
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          error={state.errors?.confirmPassword?.[0]}
        />

        <SubmitButton className="w-full" size="lg" pendingLabel="Updating password…">
          Set new password
        </SubmitButton>
      </form>
    </div>
  );
}
