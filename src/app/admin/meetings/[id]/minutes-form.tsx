"use client";

import { useActionState } from "react";

import { publishMinutes, type MeetingActionState } from "@/actions/meetings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MeetingActionState = { ok: false };

export function MinutesForm({ meetingId }: { meetingId: string }) {
  const [state, formAction] = useActionState(publishMinutes, initialState);
  const err = state.errors ?? {};

  return (
    <Card>
      <CardHeader>
        <CardTitle>Publish minutes</CardTitle>
        <p className="text-sm text-muted-foreground">
          Publishing marks the meeting completed and notifies everyone in its audience.
        </p>
      </CardHeader>

      <CardContent>
        {state.message && (
          <Alert variant={state.ok ? "success" : "destructive"} className="mb-5">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4" noValidate>
          <input type="hidden" name="meetingId" value={meetingId} />

          <Field
            label="Minutes"
            htmlFor="minutes"
            required
            error={err.minutes}
            hint="The record of discussion. Supports ## headings, - lists and **bold**."
          >
            <Textarea id="minutes" name="minutes" rows={14} required />
          </Field>

          <Field
            label="Decisions"
            htmlFor="decisions"
            error={err.decisions}
            hint="What was agreed. Keep each decision on its own line."
          >
            <Textarea id="decisions" name="decisions" rows={5} />
          </Field>

          <Field
            label="Resolutions"
            htmlFor="resolutions"
            error={err.resolutions}
            hint="Formal resolutions passed, with the vote outcome if one was taken."
          >
            <Textarea id="resolutions" name="resolutions" rows={5} />
          </Field>

          <FileUploader
            name="attachment"
            label="Attach a signed copy (optional)"
            description="A scanned, signed PDF of the minutes for the permanent record."
          />

          <Alert variant="warning" title="Minutes are the association's formal record">
            Once published they become the reference for what was decided. Corrections
            should be minuted at the next meeting rather than edited in silently.
          </Alert>

          <SubmitButton size="lg" pendingLabel="Publishing…">
            Publish minutes
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
