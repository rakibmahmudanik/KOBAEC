"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Play, Square, XCircle } from "lucide-react";

import { changeVoteStatus, type VoteActionState } from "@/actions/votes";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: VoteActionState = { ok: false };

export function VoteStatusActions({
  voteId,
  title,
  status,
}: {
  voteId: string;
  title: string;
  status: string;
}) {
  const [state, formAction] = useActionState(changeVoteStatus, initialState);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  if (status === "CLOSED" || status === "CANCELLED") return null;

  return (
    <>
      {(status === "DRAFT" || status === "SCHEDULED") && (
        <form action={formAction}>
          <input type="hidden" name="voteId" value={voteId} />
          <input type="hidden" name="status" value="OPEN" />
          <SubmitButton variant="default" size="sm" pendingLabel="Opening…">
            <Play className="size-3.5" />
            Open voting
          </SubmitButton>
        </form>
      )}

      {status === "OPEN" && (
        <ConfirmationDialog
          trigger={
            <Button variant="outline" size="sm">
              <Square className="size-3.5" />
              Close voting
            </Button>
          }
          title={`Close voting on ${title}`}
          warning="No further ballots can be cast. If result visibility is set to publish on close, members will see the tally immediately."
          confirmLabel="Close voting"
          action={formAction}
          hiddenFields={{ voteId, status: "CLOSED" }}
        />
      )}

      <ConfirmationDialog
        trigger={
          <Button variant="destructive" size="sm">
            <XCircle className="size-3.5" />
            Cancel
          </Button>
        }
        title={`Cancel ${title}`}
        warning="The vote is voided. Ballots already cast are retained on record but the vote produces no outcome. Cancelling is logged with your reason."
        confirmLabel="Cancel vote"
        destructive
        requireReason
        reasonLabel="Reason for cancellation"
        action={formAction}
        hiddenFields={{ voteId, status: "CANCELLED" }}
      />
    </>
  );
}
