"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { toggleArchive, type MessageActionState } from "@/actions/messages";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MessageActionState = { ok: false };

export function ArchiveButton({
  conversationId,
  children,
}: {
  conversationId: string;
  children: React.ReactNode;
}) {
  const [state, formAction] = useActionState(toggleArchive, initialState);

  useEffect(() => {
    if (state.message) toast.success(state.message);
  }, [state]);

  return (
    <form action={formAction}>
      <input type="hidden" name="conversationId" value={conversationId} />
      <SubmitButton variant="outline" size="sm" pendingLabel="Working…">
        {children}
      </SubmitButton>
    </form>
  );
}
