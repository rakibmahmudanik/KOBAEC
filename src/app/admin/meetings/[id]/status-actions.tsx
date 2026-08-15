"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Play, XCircle, CalendarClock } from "lucide-react";

import { changeMeetingStatus, type MeetingActionState } from "@/actions/meetings";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MeetingActionState = { ok: false };

export function MeetingStatusActions({
  meetingId,
  title,
  status,
}: {
  meetingId: string;
  title: string;
  status: string;
}) {
  const [state, formAction] = useActionState(changeMeetingStatus, initialState);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  const isOpen = status === "SCHEDULED" || status === "IN_PROGRESS";

  if (!isOpen) return null;

  return (
    <>
      {status === "SCHEDULED" && (
        <form action={formAction}>
          <input type="hidden" name="meetingId" value={meetingId} />
          <input type="hidden" name="status" value="IN_PROGRESS" />
          <SubmitButton variant="outline" size="sm" pendingLabel="Working…">
            <Play className="size-3.5" />
            Mark in progress
          </SubmitButton>
        </form>
      )}

      <ConfirmationDialog
        trigger={
          <Button variant="outline" size="sm">
            <CalendarClock className="size-3.5" />
            Postpone
          </Button>
        }
        title={`Postpone ${title}`}
        warning="Everyone in the meeting's audience is notified by in-app message and email. Schedule the replacement separately."
        confirmLabel="Postpone meeting"
        requireReason
        reasonLabel="Reason for postponement"
        action={formAction}
        hiddenFields={{ meetingId, status: "POSTPONED" }}
      />

      <ConfirmationDialog
        trigger={
          <Button variant="destructive" size="sm">
            <XCircle className="size-3.5" />
            Cancel
          </Button>
        }
        title={`Cancel ${title}`}
        warning="Everyone in the meeting's audience is notified by in-app message and email. The meeting record and its attendance responses are kept."
        confirmLabel="Cancel meeting"
        destructive
        requireReason
        reasonLabel="Reason for cancellation"
        action={formAction}
        hiddenFields={{ meetingId, status: "CANCELLED" }}
      />
    </>
  );
}
