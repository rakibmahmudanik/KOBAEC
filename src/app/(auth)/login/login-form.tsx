"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";

import { loginAction, type AuthState } from "@/actions/auth";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AuthState = { ok: false };

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [useBackupCode, setUseBackupCode] = useState(false);
  const err = state.errors ?? {};

  // Once the password is accepted the form switches to the second factor and
  // keeps the credentials so the single credentials call can complete.
  const twoFactorStage = Boolean(state.needsTwoFactor);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />

      {state.message && (
        <Alert variant={twoFactorStage && !state.errors ? "info" : "destructive"}>
          {state.message}
        </Alert>
      )}

      <Field label="Email address" htmlFor="email" required error={err.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus={!twoFactorStage}
          readOnly={twoFactorStage}
          className={twoFactorStage ? "bg-muted" : undefined}
        />
      </Field>

      <Field label="Password" htmlFor="password" required error={err.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          readOnly={twoFactorStage}
          className={twoFactorStage ? "bg-muted" : undefined}
        />
      </Field>

      {twoFactorStage && (
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Two-factor authentication
          </p>

          {useBackupCode ? (
            <Field
              label="Backup code"
              htmlFor="backupCode"
              required
              className="mt-3"
              hint="Each backup code works once."
            >
              <Input
                id="backupCode"
                name="backupCode"
                autoComplete="one-time-code"
                placeholder="XXXXX-XXXXX"
                autoFocus
                required
                className="font-mono uppercase"
              />
            </Field>
          ) : (
            <Field
              label="Authenticator code"
              htmlFor="totp"
              required
              className="mt-3"
              hint="6-digit code from your authenticator app."
            >
              <Input
                id="totp"
                name="totp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                autoFocus
                required
                className="font-mono text-lg tracking-[0.3em]"
              />
            </Field>
          )}

          <Button
            type="button"
            variant="link"
            size="sm"
            className="mt-2 h-auto p-0"
            onClick={() => setUseBackupCode((v) => !v)}
          >
            <KeyRound className="size-3.5" />
            {useBackupCode ? "Use authenticator code instead" : "Use a backup code instead"}
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <Link
          href="/forgot-password"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Forgot password?
        </Link>
      </div>

      <SubmitButton className="w-full" size="lg" pendingLabel="Signing in…">
        {twoFactorStage ? "Verify and sign in" : "Sign in"}
      </SubmitButton>
    </form>
  );
}
