"use client";

import { useActionState, useState, useTransition } from "react";
import { ShieldCheck, Copy, Check, KeyRound, AlertTriangle } from "lucide-react";

import {
  beginTwoFactorSetup,
  confirmTwoFactorSetup,
  disableTwoFactor,
  regenerateBackupCodes,
  type TwoFactorState,
} from "@/actions/two-factor";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: TwoFactorState = { ok: false };

export function TwoFactorPanel({
  enabled,
  mandatory,
  remainingBackupCodes,
}: {
  enabled: boolean;
  mandatory: boolean;
  remainingBackupCodes: number;
}) {
  const [setup, setSetup] = useState<TwoFactorState["setup"]>();
  const [starting, startSetup] = useTransition();

  const [confirmState, confirmAction] = useActionState(
    confirmTwoFactorSetup,
    initialState,
  );
  const [disableState, disableAction] = useActionState(disableTwoFactor, initialState);
  const [regenState, regenAction] = useActionState(regenerateBackupCodes, initialState);

  // Codes surface once, from whichever action produced them.
  const codes = confirmState.backupCodes ?? regenState.backupCodes;
  const isEnabled = enabled || confirmState.ok;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />
          Two-factor authentication
          {isEnabled ? (
            <Badge variant="success">Enabled</Badge>
          ) : (
            <Badge variant={mandatory ? "danger" : "neutral"}>
              {mandatory ? "Required" : "Not enabled"}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent>
        {codes && <BackupCodes codes={codes} />}

        {/* ── Already enabled ──────────────────────────────────────────── */}
        {isEnabled && !codes && (
          <>
            <p className="text-sm text-muted-foreground">
              Sign-in requires a code from your authenticator app. You have{" "}
              <strong className="text-foreground">{remainingBackupCodes}</strong> unused
              backup {remainingBackupCodes === 1 ? "code" : "codes"} remaining.
            </p>

            {remainingBackupCodes <= 2 && (
              <Alert variant="warning" className="mt-4" title="Running low on backup codes">
                Generate a new set before you run out — without codes or your device you
                will need a super admin to reset the account.
              </Alert>
            )}

            <div className="mt-5 space-y-5 border-t border-border pt-5">
              <form action={regenAction} className="space-y-3">
                <p className="text-sm font-medium">Generate new backup codes</p>
                <p className="text-xs text-muted-foreground">
                  Issues ten fresh codes and immediately invalidates any unused ones.
                </p>
                {regenState.message && !regenState.ok && (
                  <Alert variant="destructive">{regenState.message}</Alert>
                )}
                <Field
                  label="Confirm your password"
                  htmlFor="regen-password"
                  required
                  error={regenState.errors?.password}
                  className="sm:max-w-xs"
                >
                  <Input
                    id="regen-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </Field>
                <SubmitButton variant="outline" size="sm" pendingLabel="Generating…">
                  <KeyRound className="size-3.5" />
                  Generate new codes
                </SubmitButton>
              </form>

              {mandatory ? (
                <Alert variant="info" title="Cannot be switched off">
                  Two-factor authentication is mandatory for your role. If you lose your
                  device, a super admin can reset it for you.
                </Alert>
              ) : (
                <form action={disableAction} className="space-y-3 border-t border-border pt-5">
                  <p className="text-sm font-medium">Turn off two-factor authentication</p>
                  {disableState.message && (
                    <Alert variant={disableState.ok ? "success" : "destructive"}>
                      {disableState.message}
                    </Alert>
                  )}
                  <Field
                    label="Confirm your password"
                    htmlFor="disable-password"
                    required
                    error={disableState.errors?.password}
                    className="sm:max-w-xs"
                  >
                    <Input
                      id="disable-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                    />
                  </Field>
                  <SubmitButton variant="destructive" size="sm" pendingLabel="Disabling…">
                    Disable two-factor
                  </SubmitButton>
                </form>
              )}
            </div>
          </>
        )}

        {/* ── Not enabled — enrolment ──────────────────────────────────── */}
        {!isEnabled && (
          <>
            {mandatory && (
              <Alert
                variant="warning"
                className="mb-4"
                title="Required for your role"
              >
                <span className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Your account can read member records and take binding administrative
                  actions. Set this up now.
                </span>
              </Alert>
            )}

            {!setup ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Adds a second step at sign-in: a six-digit code from an authenticator app
                  such as Google Authenticator, Microsoft Authenticator, 1Password or Authy.
                </p>
                <Button
                  className="mt-4"
                  disabled={starting}
                  onClick={() =>
                    startSetup(async () => {
                      const result = await beginTwoFactorSetup();
                      setSetup(result.setup);
                    })
                  }
                >
                  {starting ? "Preparing…" : "Set up two-factor authentication"}
                </Button>
              </>
            ) : (
              <div className="space-y-5">
                <ol className="space-y-5">
                  <li>
                    <p className="text-sm font-medium">1. Scan this code</p>
                    <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={setup.qrDataUri}
                        alt="Two-factor setup QR code"
                        className="size-40 shrink-0 rounded-lg border border-border bg-white p-2"
                      />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                          Cannot scan? Enter this key manually:
                        </p>
                        <CopyableSecret value={setup.secret} />
                      </div>
                    </div>
                  </li>

                  <li>
                    <p className="text-sm font-medium">
                      2. Enter the code your app displays
                    </p>
                    <form action={confirmAction} className="mt-3 space-y-3">
                      {confirmState.message && !confirmState.ok && (
                        <Alert variant="destructive">{confirmState.message}</Alert>
                      )}
                      <Field
                        label="Authenticator code"
                        htmlFor="totp"
                        required
                        error={confirmState.errors?.totp}
                        className="sm:max-w-[200px]"
                      >
                        <Input
                          id="totp"
                          name="totp"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="000000"
                          required
                          className="font-mono text-lg tracking-[0.3em]"
                        />
                      </Field>
                      <SubmitButton pendingLabel="Verifying…">
                        Verify and enable
                      </SubmitButton>
                    </form>
                  </li>
                </ol>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);

  return (
    <Alert variant="success" title="Save these backup codes now" className="mb-5">
      <p>
        Each code works once, and this is the only time they are shown. Store them
        somewhere you can reach without your phone.
      </p>

      <ul className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-emerald-300 bg-white/60 p-3 font-mono text-sm dark:border-emerald-800 dark:bg-black/20">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => {
          void navigator.clipboard.writeText(codes.join("\n"));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "Copied" : "Copy all codes"}
      </Button>
    </Alert>
  );
}

function CopyableSecret({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="mt-1.5 flex items-center gap-2">
      <code className="min-w-0 flex-1 break-all rounded border border-border bg-muted px-2 py-1.5 font-mono text-xs">
        {value}
      </code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Copy setup key"
        onClick={() => {
          void navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </Button>
    </div>
  );
}
