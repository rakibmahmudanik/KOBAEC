"use client";

import { useActionState } from "react";
import { Scale } from "lucide-react";

import { submitAppeal, type DisciplinaryActionState } from "@/actions/disciplinary";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox, Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: DisciplinaryActionState = { ok: false };

export function AppealDialog({
  actionId,
  actionType,
  violation,
  deadlineLabel,
}: {
  actionId: string;
  actionType: string;
  violation: string;
  deadlineLabel: string;
}) {
  const [state, formAction] = useActionState(submitAppeal, initialState);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Scale className="size-3.5" />
          Appeal this decision
        </Button>
      </DialogTrigger>

      <DialogContent side="right">
        <form action={formAction}>
          <input type="hidden" name="disciplinaryActionId" value={actionId} />

          <DialogHeader>
            <DialogTitle>Appeal a disciplinary decision</DialogTitle>
            <DialogDescription>
              {actionType.replace(/_/g, " ").toLowerCase()} — {violation}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-4">
            {state.message && (
              <Alert variant={state.ok ? "success" : "destructive"}>{state.message}</Alert>
            )}

            {!state.ok && (
              <>
                <Alert variant="info" title="Permitted grounds">
                  <p>An appeal must rest on at least one of:</p>
                  <ul className="mt-1.5 space-y-1">
                    <li>
                      — <strong>Procedural unfairness</strong> — you were not given the
                      substance of the case, or a fair opportunity to answer it.
                    </li>
                    <li>
                      — <strong>New evidence</strong> — material that was not available
                      when the decision was made.
                    </li>
                    <li>
                      — <strong>Disproportionate sanction</strong> — the finding is
                      accepted but the penalty does not match it.
                    </li>
                  </ul>
                  <p className="mt-2">
                    Disagreeing with a finding that was properly reached is not a ground of
                    appeal.
                  </p>
                </Alert>

                <Field
                  label="Grounds of appeal"
                  htmlFor="grounds"
                  required
                  error={state.errors?.grounds}
                  hint="Set out which ground you rely on and why, in full. You get one opportunity."
                >
                  <Textarea id="grounds" name="grounds" rows={12} required />
                </Field>

                <FileUploader
                  name="documents"
                  label="Supporting documents"
                  description="Any new evidence you rely on."
                  multiple
                />

                <Alert variant="warning">
                  Lodging an appeal does <strong>not</strong> suspend the sanction. It
                  remains in force, and visible publicly where applicable, until the
                  executive committee decides.
                </Alert>

                <label className="flex cursor-pointer items-start gap-3">
                  <Checkbox id="confirm" name="confirm" required className="mt-0.5" />
                  <span className="text-sm">
                    I am authorised to lodge this appeal on behalf of my agency, the
                    grounds above are stated truthfully, and I understand the deadline is{" "}
                    {deadlineLabel}.
                  </span>
                </label>
                {state.errors?.confirm && (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {state.errors.confirm[0]}
                  </p>
                )}
              </>
            )}
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {state.ok ? "Close" : "Cancel"}
              </Button>
            </DialogClose>
            {!state.ok && (
              <SubmitButton pendingLabel="Lodging…">Lodge appeal</SubmitButton>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
