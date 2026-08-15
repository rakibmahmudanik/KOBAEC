"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Pin, PinOff, Lock, Unlock, Trash2 } from "lucide-react";

import { moderateDiscussion, type DiscussionActionState } from "@/actions/discussions";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: DiscussionActionState = { ok: false };

/**
 * Moderation controls, shown only to holders of `discussions.moderate`.
 * Removal is soft-deleted and audited — moderation decisions stay reviewable.
 */
export function ModerationBar({
  discussionId,
  isPinned,
  isLocked,
  title,
}: {
  discussionId: string;
  isPinned: boolean;
  isLocked: boolean;
  title: string;
}) {
  const [state, formAction] = useActionState(moderateDiscussion, initialState);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  return (
    <>
      <form action={formAction}>
        <input type="hidden" name="discussionId" value={discussionId} />
        <input type="hidden" name="action" value="pin" />
        <SubmitButton variant="outline" size="sm" pendingLabel="Working…">
          {isPinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
          {isPinned ? "Unpin" : "Pin"}
        </SubmitButton>
      </form>

      <form action={formAction}>
        <input type="hidden" name="discussionId" value={discussionId} />
        <input type="hidden" name="action" value="lock" />
        <SubmitButton variant="outline" size="sm" pendingLabel="Working…">
          {isLocked ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}
          {isLocked ? "Unlock" : "Lock"}
        </SubmitButton>
      </form>

      <ConfirmationDialog
        trigger={
          <Button variant="destructive" size="sm">
            <Trash2 className="size-3.5" />
            Remove
          </Button>
        }
        title="Remove this discussion"
        description={title}
        warning="The discussion is hidden from members but retained for review. The removal, and your reason, are written to the audit log."
        confirmLabel="Remove discussion"
        destructive
        requireReason
        reasonLabel="Reason for removal"
        action={formAction}
        hiddenFields={{ discussionId, action: "remove" }}
      />
    </>
  );
}
