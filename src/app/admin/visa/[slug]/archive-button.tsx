"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

import { archiveVisaArticle, type VisaActionState } from "@/actions/visa";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";

const initialState: VisaActionState = { ok: false };

export function ArchiveArticleButton({
  articleId,
  title,
}: {
  articleId: string;
  title: string;
}) {
  const [state, formAction] = useActionState(archiveVisaArticle, initialState);

  useEffect(() => {
    if (state.message && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <ConfirmationDialog
      trigger={
        <Button variant="destructive">
          <Trash2 className="size-4" />
          Archive
        </Button>
      }
      title="Archive this article"
      description={title}
      warning="The article is unpublished and hidden from members. It is retained in the database, and the archival is written to the audit log."
      confirmLabel="Archive article"
      destructive
      requireReason
      reasonLabel="Reason for archiving"
      action={formAction}
      hiddenFields={{ articleId }}
    />
  );
}
