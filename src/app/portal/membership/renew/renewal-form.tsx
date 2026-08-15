"use client";

import { useActionState } from "react";
import Link from "next/link";

import { submitRenewal, type RenewalActionState } from "@/actions/renewal";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: RenewalActionState = { ok: false };

export function RenewalForm() {
  const [state, formAction] = useActionState(submitRenewal, initialState);
  const err = state.errors ?? {};

  if (state.ok) {
    return (
      <Card>
        <CardContent className="p-6">
          <Alert variant="success" title="Renewal submitted">
            {state.message}
          </Alert>
          <Button asChild className="mt-4">
            <Link href="/portal/membership">Back to membership</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Payment details</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Payment method"
              htmlFor="paymentMethod"
              required
              error={err.paymentMethod}
            >
              <Select id="paymentMethod" name="paymentMethod" required defaultValue="">
                <option value="" disabled>
                  Select…
                </option>
                <option value="Bank transfer">Bank transfer</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
                <option value="Cash">Cash (at the secretariat)</option>
                <option value="Cheque">Cheque</option>
              </Select>
            </Field>

            <Field
              label="Transaction reference"
              htmlFor="transactionRef"
              required
              error={err.transactionRef}
              hint="Bank reference, mobile-money TrxID or receipt number."
            >
              <Input id="transactionRef" name="transactionRef" required />
            </Field>

            <Field label="Date paid" htmlFor="paidAt" required error={err.paidAt}>
              <Input id="paidAt" name="paidAt" type="date" required />
            </Field>
          </div>

          <FileUploader
            name="receipt"
            label="Payment receipt (recommended)"
            description="A screenshot or scan speeds up verification considerably."
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Documents</h2>

          <FileUploader
            name="tradeLicense"
            label="Updated trade licence"
            description="Upload if your licence has been renewed since your last submission. Required for good standing if the one on file has expired."
          />

          <Field
            label="Note to the secretariat (optional)"
            htmlFor="note"
            error={err.note}
          >
            <Textarea id="note" name="note" rows={3} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <label className="flex cursor-pointer items-start gap-3">
            <Checkbox id="confirmDetails" name="confirmDetails" required className="mt-0.5" />
            <span className="text-sm">
              I confirm the agency details on file are current and accurate, that the
              agency remains legally registered and in operation, and that it continues to
              be bound by all KOBAEC policies including any published since our last
              renewal.
            </span>
          </label>
          {err.confirmDetails && (
            <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
              {err.confirmDetails[0]}
            </p>
          )}
        </CardContent>
      </Card>

      <Alert variant="info">
        Submitting does not renew your membership on its own. The secretariat verifies the
        payment and documents, then confirms the new term — you will be notified either
        way.
      </Alert>

      <SubmitButton size="lg" pendingLabel="Submitting…">
        Submit renewal
      </SubmitButton>
    </form>
  );
}
