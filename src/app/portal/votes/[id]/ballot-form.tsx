"use client";

import { useActionState, useState } from "react";

import { castVote, type VoteActionState } from "@/actions/votes";
import { Alert } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: VoteActionState = { ok: false };

export function BallotForm({
  voteId,
  options,
}: {
  voteId: string;
  options: { id: string; label: string; description: string | null }[];
}) {
  const [state, formAction] = useActionState(castVote, initialState);
  const [selected, setSelected] = useState("");
  const [confirming, setConfirming] = useState(false);

  if (state.ok) {
    return (
      <Alert variant="success" title="Ballot recorded">
        {state.message}
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="voteId" value={voteId} />
      <input type="hidden" name="optionId" value={selected} />

      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <fieldset>
        <legend className="sr-only">Ballot options</legend>
        <ul className="space-y-2">
          {options.map((option) => {
            const active = selected === option.id;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(option.id);
                    setConfirming(false);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                    active
                      ? "border-primary bg-accent"
                      : "border-border hover:bg-accent/60",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2",
                      active ? "border-primary" : "border-muted-foreground",
                    )}
                    aria-hidden="true"
                  >
                    {active && <span className="size-2 rounded-full bg-primary" />}
                  </span>

                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{option.label}</span>
                    {option.description && (
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {option.description}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {state.errors?.optionId && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {state.errors.optionId[0]}
        </p>
      )}

      {/* Two-step submit — a ballot cannot be withdrawn, so a stray click
          should not cast it. */}
      {confirming ? (
        <Alert variant="warning" title="Confirm your ballot">
          <p>
            You are voting{" "}
            <strong>{options.find((o) => o.id === selected)?.label}</strong> on behalf of
            your agency. This cannot be changed once submitted.
          </p>
          <div className="mt-3 flex gap-2">
            <SubmitButton pendingLabel="Submitting…">Confirm and submit</SubmitButton>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Go back
            </button>
          </div>
        </Alert>
      ) : (
        <button
          type="button"
          disabled={!selected}
          onClick={() => setConfirming(true)}
          className={cn(
            "inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors",
            "hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50",
          )}
        >
          Continue
        </button>
      )}
    </form>
  );
}
