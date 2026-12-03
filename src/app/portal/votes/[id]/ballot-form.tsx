"use client";

import { useActionState, useState } from "react";

import { castVote, type VoteActionState } from "@/actions/votes";
import { Button, Card, Notice } from "@/components/kit";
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
      <Notice tone="success" title="Ballot recorded">
        {state.message}
      </Notice>
    );
  }

  const chosenOption = options.find((o) => o.id === selected);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="voteId" value={voteId} />
      <input type="hidden" name="optionId" value={selected} />

      {state.message && (
        <Notice tone="danger" title="Could not cast ballot">
          {state.message}
        </Notice>
      )}

      {/* Step 1: Choose option */}
      <fieldset disabled={confirming}>
        <legend className="mb-2 text-small font-medium text-ink">
          1. Choose one option for your agency
        </legend>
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
                    "flex w-full items-start gap-3 rounded-md border p-4 text-left transition-colors duration-[120ms]",
                    active
                      ? "border-brand-700 bg-brand-50 dark:border-brand-400 dark:bg-brand-950/40"
                      : "border-border bg-surface hover:bg-surface-muted",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2",
                      active ? "border-brand-700 dark:border-brand-300" : "border-ink-muted",
                    )}
                    aria-hidden="true"
                  >
                    {active && (
                      <span className="size-2 rounded-full bg-brand-700 dark:bg-brand-300" />
                    )}
                  </span>

                  <span className="min-w-0">
                    <span className="block text-body font-medium text-ink">
                      {option.label}
                    </span>
                    {option.description && (
                      <span className="mt-0.5 block text-small text-ink-muted">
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
        <p className="text-caption font-medium text-danger" role="alert">
          {state.errors.optionId[0]}
        </p>
      )}

      {/* Steps 2 & 3: Review and confirm immutable ballot */}
      {confirming && chosenOption ? (
        <Card className="space-y-3 border-warning bg-warning-soft text-warning-ink">
          <p className="text-small font-semibold">
            2. Review and confirm your ballot
          </p>
          <p className="text-small">
            Selected choice: <strong>{chosenOption.label}</strong>
          </p>
          <p className="text-small">
            Your ballot cannot be changed or withdrawn once submitted.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <SubmitButton pendingLabel="Submitting…">Confirm and submit ballot</SubmitButton>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirming(false)}
            >
              Change choice
            </Button>
          </div>
        </Card>
      ) : (
        <Button
          type="button"
          disabled={!selected}
          onClick={() => setConfirming(true)}
        >
          Review selection
        </Button>
      )}
    </form>
  );
}
