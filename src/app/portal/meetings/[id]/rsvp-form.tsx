"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, X, HelpCircle } from "lucide-react";

import { respondToMeeting, type MeetingActionState } from "@/actions/meetings";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MeetingActionState = { ok: false };

const OPTIONS = [
  { value: "ATTENDING", label: "Attending", icon: Check, tone: "emerald" },
  { value: "NOT_ATTENDING", label: "Not attending", icon: X, tone: "red" },
  { value: "MAYBE", label: "Maybe", icon: HelpCircle, tone: "amber" },
] as const;

export function RsvpForm({
  meetingId,
  currentRsvp,
  currentNote,
}: {
  meetingId: string;
  currentRsvp: string;
  currentNote: string;
}) {
  const [state, formAction] = useActionState(respondToMeeting, initialState);
  const [selected, setSelected] = useState(
    currentRsvp === "NO_RESPONSE" ? "" : currentRsvp,
  );

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="rsvp" value={selected} />

      {state.message && !state.ok && <Alert variant="destructive">{state.message}</Alert>}

      <fieldset>
        <legend className="sr-only">Attendance response</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {OPTIONS.map((option) => {
            const active = selected === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelected(option.value)}
                aria-pressed={active}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? option.tone === "emerald"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : option.tone === "red"
                        ? "border-red-500 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                        : "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                    : "border-border hover:bg-accent",
                )}
              >
                <option.icon className="size-4" aria-hidden="true" />
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field
        label="Note (optional)"
        htmlFor="note"
        hint="Visible to the organiser — e.g. who will attend on the agency's behalf."
      >
        <Textarea id="note" name="note" rows={2} defaultValue={currentNote} />
      </Field>

      <SubmitButton disabled={!selected} pendingLabel="Saving…">
        {currentRsvp === "NO_RESPONSE" ? "Submit response" : "Update response"}
      </SubmitButton>
    </form>
  );
}
