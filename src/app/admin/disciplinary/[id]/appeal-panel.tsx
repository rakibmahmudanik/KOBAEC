"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Scale } from "lucide-react";

import { decideAppeal, type DisciplinaryActionState } from "@/actions/disciplinary";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: DisciplinaryActionState = { ok: false };

/** What an appeal may become, given where it is now. */
const NEXT_STATES: Record<string, string[]> = {
  SUBMITTED: ["UNDER_REVIEW", "HEARING_SCHEDULED", "APPROVED", "REJECTED"],
  UNDER_REVIEW: ["HEARING_SCHEDULED", "APPROVED", "REJECTED"],
  HEARING_SCHEDULED: ["APPROVED", "REJECTED"],
  APPROVED: ["CLOSED"],
  REJECTED: ["CLOSED"],
};

const LABELS: Record<string, string> = {
  UNDER_REVIEW: "Under review",
  HEARING_SCHEDULED: "Schedule a hearing",
  APPROVED: "Uphold the appeal",
  REJECTED: "Reject the appeal",
  CLOSED: "Close",
};

export function AppealDecisionPanel({
  appealId,
  reference,
  currentStatus,
  sanctionType,
  agencyName,
}: {
  appealId: string;
  reference: string;
  currentStatus: string;
  sanctionType: string;
  agencyName: string;
}) {
  const [state, formAction] = useActionState(decideAppeal, initialState);
  const [next, setNext] = useState("");

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  const options = NEXT_STATES[currentStatus] ?? [];
  const isFinal = next === "APPROVED" || next === "REJECTED";
  const restoresAgency =
    next === "APPROVED" &&
    ["TEMPORARY_SUSPENSION", "MEMBERSHIP_TERMINATION"].includes(sanctionType);

  return (
    <Card className="border-brand-200 dark:border-brand-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scale className="size-4 text-muted-foreground" aria-hidden="true" />
          Decide appeal {reference}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Permitted grounds are procedural unfairness, new evidence, or a disproportionate
          sanction — not simple disagreement with the finding.
        </p>
      </CardHeader>

      <CardContent>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="appealId" value={appealId} />

          {state.message && !state.ok && (
            <Alert variant="destructive">{state.message}</Alert>
          )}

          <Field label="Outcome" htmlFor="status" required error={state.errors?.status}>
            <Select
              id="status"
              name="status"
              required
              value={next}
              onChange={(e) => setNext(e.target.value)}
            >
              <option value="" disabled>
                Choose…
              </option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {LABELS[option] ?? option}
                </option>
              ))}
            </Select>
          </Field>

          {next === "HEARING_SCHEDULED" && (
            <Field
              label="Hearing date and time"
              htmlFor="hearingScheduledAt"
              required
              error={state.errors?.hearingScheduledAt}
            >
              <Input
                id="hearingScheduledAt"
                name="hearingScheduledAt"
                type="datetime-local"
                required
              />
            </Field>
          )}

          {isFinal && (
            <Field
              label="Reasoned decision"
              htmlFor="decision"
              required
              error={state.errors?.decision}
              hint="Sent to the agency and retained permanently. Address each ground raised."
            >
              <Textarea id="decision" name="decision" rows={6} required />
            </Field>
          )}

          {restoresAgency && (
            <Alert variant="warning" title="Upholding this appeal restores the agency">
              {sanctionType === "MEMBERSHIP_TERMINATION"
                ? `${agencyName} is reinstated as an active member, its user accounts re-enabled and its public listing restored.`
                : `${agencyName} is returned to active status and its suspension lifted immediately.`}{" "}
              The sanction is marked overturned, not deleted.
            </Alert>
          )}

          {next === "REJECTED" && (
            <Alert variant="info">
              The original sanction stands and returns to active status. The agency has no
              further right of appeal on the same grounds.
            </Alert>
          )}

          <SubmitButton
            disabled={!next}
            variant={next === "REJECTED" ? "destructive" : "default"}
            pendingLabel="Recording…"
          >
            Record decision
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
