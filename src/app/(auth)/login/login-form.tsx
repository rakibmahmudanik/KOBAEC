"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";

import { loginAction, type AuthState } from "@/actions/auth";
import { Button, Field, Notice } from "@/components/kit";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AuthState = { ok: false };

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [useBackupCode, setUseBackupCode] = useState(false);
  const err = state.errors ?? {};

  // After password check passes, keep credentials read-only while prompting for 2FA.
  const twoFactorStage = Boolean(state.needsTwoFactor);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />

      {state.message && (
        <Notice
          tone={twoFactorStage && !state.errors ? "info" : "danger"}
          title={twoFactorStage && !state.errors ? "Two-factor step" : "Sign in problem"}
        >
          {state.message}
        </Notice>
      )}

      <Field
        label="Email address"
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        required
        autoFocus={!twoFactorStage}
        readOnly={twoFactorStage}
        error={err.email?.[0]}
        className={twoFactorStage ? "bg-surface-muted" : undefined}
      />

      <Field
        label="Password"
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        readOnly={twoFactorStage}
        error={err.password?.[0]}
        className={twoFactorStage ? "bg-surface-muted" : undefined}
      />

      {twoFactorStage && (
        <div className="rounded-md border border-border bg-surface-muted p-4">
          <p className="flex items-center gap-2 text-small font-medium text-ink">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Two-factor authentication
          </p>

          {useBackupCode ? (
            <div className="mt-3">
              <Field
                label="Backup code"
                id="backupCode"
                name="backupCode"
                autoComplete="one-time-code"
                placeholder="XXXXX-XXXXX"
                autoFocus
                required
                hint="Each backup code works once."
                className="font-mono uppercase"
              />
            </div>
          ) : (
            <div className="mt-3">
              <Field
                label="Authenticator code"
                id="totp"
                name="totp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                autoFocus
                required
                hint="6-digit code from your authenticator app."
                className="font-mono text-body tracking-[0.25em]"
              />
            </div>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 h-auto px-0"
            onClick={() => setUseBackupCode((v) => !v)}
          >
            <KeyRound className="size-3.5" aria-hidden="true" />
            {useBackupCode ? "Use authenticator code instead" : "Use a backup code instead"}
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <Link
          href="/forgot-password"
          className="text-small text-ink-muted hover:text-ink hover:underline"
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
