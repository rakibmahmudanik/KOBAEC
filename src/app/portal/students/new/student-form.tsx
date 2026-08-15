"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Search } from "lucide-react";

import {
  registerStudent,
  checkPassport,
  type StudentActionState,
} from "@/actions/students";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: StudentActionState = { ok: false };

export function StudentForm({
  universities,
}: {
  universities: { id: string; name: string; city: string }[];
}) {
  const [state, formAction] = useActionState(registerStudent, initialState);
  const [passport, setPassport] = useState("");
  const [checking, startCheck] = useTransition();
  const [checkResult, setCheckResult] = useState<{
    exists: boolean;
    ownedByYou: boolean;
  } | null>(null);

  const err = state.errors ?? {};

  // Registration succeeded — show the outcome rather than the form again.
  if (state.ok) {
    return (
      <Card>
        <CardContent className="p-6">
          <Alert
            variant={state.duplicateWarning ? "warning" : "success"}
            title={
              state.duplicateWarning
                ? "Registered — possible duplicate"
                : "Student registered"
            }
          >
            <p>{state.message}</p>
            {state.duplicateWarning && (
              <p className="mt-2">
                Your registration has been recorded and the secretariat notified. Do not
                approach the student about a transfer until KOBAEC has confirmed the
                position — the Student Transfer Policy requires a written handover and
                fourteen days&apos; notice.
              </p>
            )}
          </Alert>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/portal/students">View registrations</Link>
            </Button>
            {state.duplicateWarning && (
              <Button asChild variant="outline">
                <Link href="/portal/messages">Message the secretariat</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Student identity</h2>

          <Field
            label="Passport number"
            htmlFor="passportNumber"
            required
            error={err.passportNumber}
            hint="Exactly as printed. Letters and digits only."
          >
            <div className="flex gap-2">
              <Input
                id="passportNumber"
                name="passportNumber"
                required
                value={passport}
                onChange={(e) => {
                  setPassport(e.target.value.toUpperCase());
                  setCheckResult(null);
                }}
                className="font-mono uppercase"
                placeholder="A01234567"
              />
              <Button
                type="button"
                variant="outline"
                disabled={passport.trim().length < 6 || checking}
                onClick={() =>
                  startCheck(async () => {
                    setCheckResult(await checkPassport(passport));
                  })
                }
              >
                <Search className="size-4" />
                {checking ? "Checking…" : "Check"}
              </Button>
            </div>
          </Field>

          {/* Pre-check result. Deliberately says nothing about who holds it. */}
          {checkResult && (
            <Alert
              variant={
                checkResult.ownedByYou
                  ? "destructive"
                  : checkResult.exists
                    ? "warning"
                    : "success"
              }
              title={
                checkResult.ownedByYou
                  ? "Already registered by your agency"
                  : checkResult.exists
                    ? "Possible duplicate registration"
                    : "No existing registration"
              }
            >
              {checkResult.ownedByYou ? (
                <p>
                  Your agency already holds a registration for this passport. Open it from
                  the registrations list to update it.
                </p>
              ) : checkResult.exists ? (
                <>
                  <p>
                    This student may already be registered with another KOBAEC member.
                    Please contact KOBAEC administration for verification.
                  </p>
                  <p className="mt-1.5 text-xs">
                    KOBAEC does not disclose which agency holds an existing registration.
                    You may still register — the secretariat will be notified and will
                    mediate.
                  </p>
                </>
              ) : (
                <p>
                  <CheckCircle2 className="mr-1 inline size-3.5" aria-hidden="true" />
                  No other member agency has registered this passport number.
                </p>
              )}
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Full name"
              htmlFor="fullName"
              required
              error={err.fullName}
              hint="As printed on the passport."
            >
              <Input id="fullName" name="fullName" required />
            </Field>

            <Field label="Date of birth" htmlFor="dateOfBirth" error={err.dateOfBirth}>
              <Input id="dateOfBirth" name="dateOfBirth" type="date" />
            </Field>

            <Field label="Phone" htmlFor="phone" error={err.phone}>
              <Input id="phone" name="phone" type="tel" />
            </Field>

            <Field label="Email" htmlFor="email" error={err.email}>
              <Input id="email" name="email" type="email" />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Application</h2>

          <Field label="University" htmlFor="universityName" error={err.universityName}>
            <Select id="universityName" name="universityName" defaultValue="">
              <option value="">Not decided yet</option>
              {universities.map((university) => (
                <option key={university.id} value={university.name}>
                  {university.name} — {university.city}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Programme" htmlFor="programName" error={err.programName}>
              <Input
                id="programName"
                name="programName"
                placeholder="Korean Language Programme"
              />
            </Field>

            <Field label="Intake" htmlFor="intake" error={err.intake}>
              <Input id="intake" name="intake" placeholder="March 2026" />
            </Field>
          </div>

          <Field label="Notes" htmlFor="notes" error={err.notes}>
            <Textarea id="notes" name="notes" rows={3} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
            <p>I confirm that:</p>
            <ul className="mt-2 space-y-1.5">
              <li>
                — The student has engaged our agency, and we hold a written service
                agreement as required by the Student Recruitment Policy.
              </li>
              <li>
                — The student has consented to their details being recorded in the KOBAEC
                register for the purpose of preventing duplicate representation.
              </li>
              <li>
                — The passport details above are taken from the student&apos;s actual
                passport, not from an unverified copy.
              </li>
            </ul>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-3">
            <Checkbox id="confirm" name="confirm" required className="mt-0.5" />
            <span className="text-sm">I have read and accept the declaration above.</span>
          </label>
          {err.confirm && (
            <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
              {err.confirm[0]}
            </p>
          )}
        </CardContent>
      </Card>

      {checkResult?.exists && !checkResult.ownedByYou && (
        <Alert variant="warning" title="You are registering a possible duplicate">
          <span className="flex items-start gap-1.5">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            This is permitted and sometimes correct — a student may genuinely have changed
            agency. The secretariat will be notified and will confirm the position with
            both parties.
          </span>
        </Alert>
      )}

      <SubmitButton size="lg" pendingLabel="Registering…">
        Register student
      </SubmitButton>
    </form>
  );
}
