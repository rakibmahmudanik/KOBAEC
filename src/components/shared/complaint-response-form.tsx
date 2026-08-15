"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Lock, Send } from "lucide-react";

import { addComplaintUpdate, type ComplaintActionState } from "@/actions/complaints";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Checkbox, Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: ComplaintActionState = { ok: false };

export function ComplaintResponseForm({
  complaintId,
  canPostInternal,
  isParty,
}: {
  complaintId: string;
  canPostInternal: boolean;
  /** True when the caller is the complainant or respondent, not a handler. */
  isParty: boolean;
}) {
  const [state, formAction] = useActionState(addComplaintUpdate, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      if (state.message) toast.success(state.message);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{isParty ? "Your response" : "Add to the case record"}</CardTitle>
        {isParty && (
          <p className="text-sm text-muted-foreground">
            Anything you post here is visible to the other party and to the KOBAEC handling
            team, and forms part of the permanent record.
          </p>
        )}
      </CardHeader>

      <CardContent>
        <form ref={formRef} action={formAction} className="space-y-4">
          <input type="hidden" name="complaintId" value={complaintId} />

          <Textarea
            name="note"
            rows={5}
            required
            placeholder={
              isParty
                ? "Set out your account, and attach anything that supports it…"
                : "Record a case note…"
            }
            aria-label="Response"
            aria-invalid={Boolean(state.errors?.note)}
          />

          {state.errors?.note && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {state.errors.note[0]}
            </p>
          )}

          <FileUploader
            name="attachment"
            label="Attach a document (optional)"
            description="PDF, image or Office file, max 10 MB."
          />

          {canPostInternal && (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
              <Checkbox name="isInternal" className="mt-0.5" />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-medium">
                  <Lock className="size-3.5" aria-hidden="true" />
                  Internal note
                </span>
                <span className="mt-0.5 block text-muted-foreground">
                  Visible only to the handling team. Neither party is notified or shown
                  this entry.
                </span>
              </span>
            </label>
          )}

          {isParty && (
            <Alert variant="info">
              Failing to respond to a complaint within fourteen days is itself a breach of
              the Code of Conduct.
            </Alert>
          )}

          <SubmitButton pendingLabel="Posting…">
            <Send className="size-4" />
            Post to the record
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
