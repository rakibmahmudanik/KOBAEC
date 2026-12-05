"use client";

import { use, useActionState } from "react";
import Link from "next/link";

import { resetPassword, type AuthState } from "@/actions/auth";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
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
        <h1 className="text-2xl font-semibold tracking-tight">Reset link missing</h1>
        <Alert variant="destructive" className="mt-5">
          This page needs a valid reset link. Request a new one from the forgot-password
          page.
        </Alert>
        <p className="mt-6 text-center text-sm">
          <Link href="/forgot-password" className="font-medium text-primary hover:underline">
            Request a reset link
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        At least 10 characters, including an uppercase letter, a lowercase letter and a
        number.
      </p>

      {state.message && (
        <Alert variant="destructive" className="mt-5">
          {state.message}
        </Alert>
      )}

      <form action={formAction} className="mt-6 space-y-4" noValidate>
        <input type="hidden" name="token" value={token} />

        <Field label="New password" htmlFor="password" required error={state.errors?.password}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            autoFocus
          />
        </Field>

        <Field
          label="Confirm new password"
          htmlFor="confirmPassword"
          required
          error={state.errors?.confirmPassword}
        >
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
          />
        </Field>

        <SubmitButton className="w-full" size="lg" pendingLabel="Updating password…">
          Set new password
        </SubmitButton>
      </form>
    </div>
  );
}
