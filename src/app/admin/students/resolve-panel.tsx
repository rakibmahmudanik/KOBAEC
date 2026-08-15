"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";

import { resolveDuplicate, type StudentActionState } from "@/actions/students";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: StudentActionState = { ok: false };

export function ResolveConflictPanel({
  studentId,
  studentName,
}: {
  studentId: string;
  studentName: string;
}) {
  const [state, formAction] = useActionState(resolveDuplicate, initialState);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  if (state.ok) {
    return <Alert variant="success">{state.message}</Alert>;
  }

  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        <CheckCircle2 className="size-3.5" />
        Record a resolution
      </Button>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="studentId" value={studentId} />

      {state.message && !state.ok && <Alert variant="destructive">{state.message}</Alert>}

      <Field
        label="How was this resolved?"
        htmlFor={`resolution-${studentId}`}
        required
        error={state.errors?.resolution}
        hint="Which agency retains representation, and on what basis. Written to the audit log."
      >
        <Textarea
          id={`resolution-${studentId}`}
          name="resolution"
          rows={3}
          required
          placeholder={`Both agencies contacted. ${studentName} confirmed in writing that they terminated the first agreement before engaging the second. Handover completed under the Student Transfer Policy.`}
        />
      </Field>

      <Alert variant="info">
        Clearing the flag records that the secretariat has mediated. It does not delete
        either registration — both remain on the register as evidence of what happened.
      </Alert>

      <div className="flex gap-2">
        <SubmitButton size="sm" pendingLabel="Recording…">
          Mark resolved
        </SubmitButton>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
