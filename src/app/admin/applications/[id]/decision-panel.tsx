"use client";

import { useActionState, useState } from "react";
import { Gavel } from "lucide-react";

import { decideApplication, type MemberActionState } from "@/actions/members";
import { canApproveApplication } from "@/lib/application-payment";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MemberActionState = { ok: false };

/** Decisions that need a written justification before they can be submitted. */
const REASON_REQUIRED = new Set(["REJECTED", "DOCUMENTS_REQUIRED"]);

export function DecisionPanel({
  applicationId,
  currentStatus,
  canApprove,
  canReject,
  paymentStatus,
}: {
  applicationId: string;
  currentStatus: string;
  canApprove: boolean;
  canReject: boolean;
  paymentStatus: string;
}) {
  const [state, formAction] = useActionState(decideApplication, initialState);
  const [decision, setDecision] = useState("UNDER_REVIEW");

  // The server refuses approval until the fee is verified; the option is
  // withheld here too so the block is visible before someone commits to it.
  const feeVerified = canApproveApplication(paymentStatus);

  const options = [
    { value: "UNDER_REVIEW", label: "Move to under review" },
    { value: "DOCUMENTS_REQUIRED", label: "Request further documents" },
    { value: "INTERVIEW_REQUIRED", label: "Require an interview" },
    { value: "EXECUTIVE_REVIEW", label: "Refer to executive committee" },
    ...(canApprove && feeVerified
      ? [{ value: "APPROVED", label: "Approve membership" }]
      : []),
    ...(canReject ? [{ value: "REJECTED", label: "Reject application" }] : []),
  ].filter((o) => o.value !== currentStatus);

  return (
    <Card className="border-brand-200 dark:border-brand-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gavel className="size-4 text-muted-foreground" aria-hidden="true" />
          Record a decision
        </CardTitle>
      </CardHeader>

      <CardContent>
        {state.message && (
          <Alert variant={state.ok ? "success" : "destructive"} className="mb-4">
            {state.message}
          </Alert>
        )}

        {canApprove && !feeVerified && (
          <Alert variant="warning" className="mb-4" title="Approval is locked">
            {paymentStatus === "REJECTED"
              ? "The membership fee payment was rejected. The applicant must submit a valid receipt before this application can be approved."
              : paymentStatus === "NOT_SUBMITTED"
                ? "No membership fee payment has been recorded against this application."
                : "Confirm the membership fee receipt above first. Approval becomes available once the payment is verified."}
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="applicationId" value={applicationId} />

          <Field label="Decision" htmlFor="decision" required error={state.errors?.decision}>
            <Select
              id="decision"
              name="decision"
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
            >
              {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={REASON_REQUIRED.has(decision) ? "Reason" : "Internal note"}
            htmlFor="comment"
            required={REASON_REQUIRED.has(decision)}
            error={state.errors?.comment}
            hint={
              decision === "REJECTED"
                ? "Sent to the applicant in the rejection email."
                : decision === "DOCUMENTS_REQUIRED"
                  ? "Sent to the applicant. Be specific about what is missing."
                  : "Recorded in the review history."
            }
          >
            <Textarea
              id="comment"
              name="comment"
              rows={4}
              required={REASON_REQUIRED.has(decision)}
            />
          </Field>

          {decision === "APPROVED" && (
            <Alert variant="warning" title="Approving creates live records">
              A membership ID, agency record, first membership term and owner account are
              created. The owner receives an email to set their password. This cannot be
              undone from this screen.
            </Alert>
          )}

          <SubmitButton
            className="w-full"
            variant={decision === "REJECTED" ? "destructive" : "default"}
            pendingLabel="Recording…"
          >
            {decision === "APPROVED" ? "Approve and admit member" : "Record decision"}
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
