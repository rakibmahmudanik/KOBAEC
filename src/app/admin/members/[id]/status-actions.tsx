"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Ban, XCircle, RotateCcw } from "lucide-react";

import { changeAgencyStatus, type MemberActionState } from "@/actions/members";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";

const initialState: MemberActionState = { ok: false };

/**
 * Suspension and termination change what the public sees and what the member
 * can do, so both sit behind a typed-confirmation dialog and require a written
 * reason that is stored in the audit log.
 */
export function MemberStatusActions({
  agencyId,
  agencyName,
  currentStatus,
  canSuspend,
  canTerminate,
  canReinstate,
}: {
  agencyId: string;
  agencyName: string;
  currentStatus: string;
  canSuspend: boolean;
  canTerminate: boolean;
  canReinstate: boolean;
}) {
  const [state, formAction] = useActionState(changeAgencyStatus, initialState);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  const isActive = currentStatus === "ACTIVE";
  const isSuspended = currentStatus === "SUSPENDED";
  const isTerminated = currentStatus === "TERMINATED";

  return (
    <>
      {isActive && canSuspend && (
        <ConfirmationDialog
          trigger={
            <Button variant="outline">
              <Ban className="size-4" />
              Suspend
            </Button>
          }
          title={`Suspend ${agencyName}`}
          description="Suspension takes effect immediately."
          warning="The public directory and verification page will show this agency as suspended. Portal access is reduced to read-only. The owner is notified with the reason you give below."
          confirmLabel="Suspend membership"
          requireReason
          reasonLabel="Reason for suspension"
          action={formAction}
          hiddenFields={{ agencyId, status: "SUSPENDED" }}
        />
      )}

      {isSuspended && canReinstate && (
        <ConfirmationDialog
          trigger={
            <Button variant="outline">
              <RotateCcw className="size-4" />
              Reinstate
            </Button>
          }
          title={`Reinstate ${agencyName}`}
          description="Membership returns to active status."
          warning="Public listing and full portal access are restored. Good standing is recomputed from the compliance checks, so it may not return to good standing immediately."
          confirmLabel="Reinstate membership"
          requireReason
          reasonLabel="Reason for reinstatement"
          action={formAction}
          hiddenFields={{ agencyId, status: "ACTIVE" }}
        />
      )}

      {!isTerminated && canTerminate && (
        <ConfirmationDialog
          trigger={
            <Button variant="destructive">
              <XCircle className="size-4" />
              Terminate
            </Button>
          }
          title={`Terminate ${agencyName}`}
          description="This ends the agency's KOBAEC membership."
          warning="The agency is removed from the public directory, all its user accounts are disabled, and verification will report the membership as terminated. The disciplinary record is retained permanently. Reversing this requires a new membership application."
          confirmLabel="Terminate membership"
          confirmText={agencyName}
          destructive
          requireReason
          reasonLabel="Reason for termination"
          action={formAction}
          hiddenFields={{ agencyId, status: "TERMINATED" }}
        />
      )}
    </>
  );
}
