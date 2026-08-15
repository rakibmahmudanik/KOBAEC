"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, X, Clock } from "lucide-react";

import { reviewAgencyDocument, type AgencyAdminState } from "@/actions/agency-admin";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: AgencyAdminState = { ok: false };

/**
 * Verify / reject controls on a single uploaded agency document.
 *
 * Verifying is one click because it is the common case; rejecting expands a
 * note field, because the member reads that note and "rejected" with no reason
 * generates a support email instead of a corrected upload.
 */
export function DocumentReview({
  documentId,
  status,
  expiryDate,
}: {
  documentId: string;
  status: string;
  expiryDate: string | null;
}) {
  const [state, formAction] = useActionState(reviewAgencyDocument, initialState);
  const [mode, setMode] = useState<"idle" | "reject" | "detail">("idle");

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      setMode("idle");
    } else {
      toast.error(state.message);
    }
  }, [state]);

  if (mode === "idle") {
    return (
      <span className="flex shrink-0 flex-wrap gap-1.5">
        {status !== "VERIFIED" && (
          <form action={formAction}>
            <input type="hidden" name="documentId" value={documentId} />
            <input type="hidden" name="status" value="VERIFIED" />
            <SubmitButton variant="outline" size="sm" pendingLabel="…">
              <Check className="size-3.5" />
              Verify
            </SubmitButton>
          </form>
        )}
        {status !== "REJECTED" && (
          <Button variant="outline" size="sm" onClick={() => setMode("reject")}>
            <X className="size-3.5" />
            Reject
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => setMode("detail")}>
          <Clock className="size-3.5" />
          More
        </Button>
      </span>
    );
  }

  return (
    <form
      action={formAction}
      className="w-full space-y-3 rounded-lg border border-border bg-muted/30 p-3"
    >
      <input type="hidden" name="documentId" value={documentId} />

      {mode === "reject" ? (
        <input type="hidden" name="status" value="REJECTED" />
      ) : (
        <Field label="Status" htmlFor={`status-${documentId}`}>
          <Select id={`status-${documentId}`} name="status" defaultValue={status}>
            <option value="PENDING_REVIEW">Pending review</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
            <option value="EXPIRED">Expired</option>
          </Select>
        </Field>
      )}

      <Field
        label={mode === "reject" ? "What is wrong with it" : "Review note"}
        htmlFor={`note-${documentId}`}
        required={mode === "reject"}
        error={state.errors?.reviewNote}
        hint="The agency sees this note on its compliance page."
      >
        <Textarea
          id={`note-${documentId}`}
          name="reviewNote"
          rows={2}
          required={mode === "reject"}
          placeholder={
            mode === "reject"
              ? "e.g. The scan is cut off — the licence number and expiry date are not readable."
              : undefined
          }
        />
      </Field>

      {mode === "detail" && (
        <Field label="Expiry date" htmlFor={`expiry-${documentId}`}>
          <Input
            id={`expiry-${documentId}`}
            name="expiryDate"
            type="date"
            defaultValue={expiryDate ?? ""}
          />
        </Field>
      )}

      <div className="flex gap-2">
        <SubmitButton
          size="sm"
          variant={mode === "reject" ? "destructive" : "default"}
          pendingLabel="Saving…"
        >
          {mode === "reject" ? "Reject document" : "Save"}
        </SubmitButton>
        <Button type="button" variant="ghost" size="sm" onClick={() => setMode("idle")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
