"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";

import { reviewRenewal, type RenewalActionState } from "@/actions/renewal";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: RenewalActionState = { ok: false };

export function RenewalReviewPanel({
  membershipId,
  agencyName,
}: {
  membershipId: string;
  agencyName: string;
}) {
  const [state, formAction] = useActionState(reviewRenewal, initialState);
  const [decision, setDecision] = useState<"APPROVE" | "REJECT" | null>(null);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  if (state.ok) {
    return <Alert variant="success">{state.message}</Alert>;
  }

  if (!decision) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setDecision("APPROVE")}>
          <CheckCircle2 className="size-4" />
          Verify payment and approve
        </Button>
        <Button variant="destructive" onClick={() => setDecision("REJECT")}>
          <XCircle className="size-4" />
          Reject renewal
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="membershipId" value={membershipId} />
      <input type="hidden" name="decision" value={decision} />

      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      {decision === "APPROVE" ? (
        <Alert variant="warning" title="Confirm before approving">
          Check the transaction reference against the bank or mobile-money record. Approving
          marks the fee verified, activates the new term for {agencyName}, closes the
          previous term and issues a certificate serial.
        </Alert>
      ) : (
        <Alert variant="destructive" title="Rejecting this renewal">
          The pending term is voided and the payment marked rejected. {agencyName} is
          notified with your reason and can resubmit.
        </Alert>
      )}

      <Field
        label={decision === "APPROVE" ? "Verification note (optional)" : "Reason"}
        htmlFor={`note-${membershipId}`}
        required={decision === "REJECT"}
        error={state.errors?.note}
        hint={
          decision === "APPROVE"
            ? "Recorded against the membership — e.g. which statement line matched."
            : "Sent to the agency owner."
        }
      >
        <Textarea
          id={`note-${membershipId}`}
          name="note"
          rows={3}
          required={decision === "REJECT"}
        />
      </Field>

      <div className="flex gap-2">
        <SubmitButton
          variant={decision === "APPROVE" ? "default" : "destructive"}
          pendingLabel="Recording…"
        >
          {decision === "APPROVE" ? "Approve renewal" : "Reject renewal"}
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setDecision(null)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
