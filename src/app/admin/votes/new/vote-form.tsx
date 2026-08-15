"use client";

import { useActionState, useState } from "react";

import { createVote, type VoteActionState } from "@/actions/votes";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: VoteActionState = { ok: false };

export function VoteForm({ eligibleCount }: { eligibleCount: number }) {
  const [state, formAction] = useActionState(createVote, initialState);
  const [anonymous, setAnonymous] = useState(false);
  const [quorum, setQuorum] = useState(0);
  const err = state.errors ?? {};

  const quorumVotes = Math.ceil((eligibleCount * quorum) / 100);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Alert variant="info" title={`${eligibleCount} agencies will be eligible`}>
        Every active member agency receives exactly one ballot, cast by its owner account.
      </Alert>

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field label="Title" htmlFor="title" required error={err.title}>
            <Input
              id="title"
              name="title"
              required
              autoFocus
              placeholder="Student Transfer Policy v2 adoption"
            />
          </Field>

          <Field
            label="The question"
            htmlFor="question"
            required
            error={err.question}
            hint="Phrase it so the options answer it directly."
          >
            <Textarea
              id="question"
              name="question"
              rows={2}
              required
              placeholder="Should KOBAEC adopt the Student Transfer Policy version 2?"
            />
          </Field>

          <Field
            label="Background"
            htmlFor="description"
            error={err.description}
            hint="Context members need to vote informed. Supports ## headings, - lists and **bold**."
          >
            <Textarea id="description" name="description" rows={5} />
          </Field>

          <Field
            label="Options"
            htmlFor="options"
            required
            error={err.options}
            hint="One per line. An Abstain option is added automatically when abstaining is allowed."
          >
            <Textarea
              id="options"
              name="options"
              rows={4}
              required
              defaultValue={"Approve\nReject"}
              className="font-mono text-sm"
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vote type" htmlFor="type" required error={err.type}>
              <Select id="type" name="type" defaultValue="RESOLUTION" required>
                <option value="POLICY">Policy vote</option>
                <option value="RESOLUTION">Resolution</option>
                <option value="EXECUTIVE_ELECTION">Executive election</option>
                <option value="GENERAL_SURVEY">General survey</option>
              </Select>
            </Field>

            <Field
              label="Result visibility"
              htmlFor="resultVisibility"
              required
              error={err.resultVisibility}
            >
              <Select
                id="resultVisibility"
                name="resultVisibility"
                defaultValue="AFTER_CLOSE"
                required
              >
                <option value="AFTER_CLOSE">Published when voting closes</option>
                <option value="ALWAYS">Live throughout</option>
                <option value="ADMIN_ONLY">Administrators only</option>
              </Select>
            </Field>

            <Field label="Opens" htmlFor="startsAt" required error={err.startsAt}>
              <Input id="startsAt" name="startsAt" type="datetime-local" required />
            </Field>

            <Field label="Closes" htmlFor="endsAt" required error={err.endsAt}>
              <Input id="endsAt" name="endsAt" type="datetime-local" required />
            </Field>
          </div>

          <Field
            label="Minimum participation (quorum)"
            htmlFor="quorumPercent"
            error={err.quorumPercent}
            hint={
              quorum > 0
                ? `${quorumVotes} of ${eligibleCount} agencies must vote for the result to be binding.`
                : "0 means no quorum requirement."
            }
            className="sm:max-w-[220px]"
          >
            <Input
              id="quorumPercent"
              name="quorumPercent"
              type="number"
              min={0}
              max={100}
              defaultValue={0}
              onChange={(e) => setQuorum(Number(e.target.value) || 0)}
            />
          </Field>

          <div className="space-y-3 border-t border-border pt-4">
            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox
                name="isAnonymous"
                className="mt-0.5"
                onCheckedChange={(checked) => setAnonymous(checked === true)}
              />
              <span className="text-sm">
                <span className="font-medium">Anonymous ballot</span>
                <span className="mt-0.5 block text-muted-foreground">
                  Ballots are stored with no link to the voting agency. Turnout stays
                  accurate, but you will never be able to tell how a given agency voted —
                  including later.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox name="allowAbstain" defaultChecked className="mt-0.5" />
              <span className="text-sm">
                <span className="font-medium">Allow abstention</span>
                <span className="mt-0.5 block text-muted-foreground">
                  Adds an Abstain option. Abstentions count toward quorum but not toward
                  any option.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox name="openNow" className="mt-0.5" />
              <span className="text-sm">
                <span className="font-medium">Open immediately and notify members</span>
                <span className="mt-0.5 block text-muted-foreground">
                  Agency owners receive an in-app notification and an email. Leave off to
                  save as scheduled and open it later.
                </span>
              </span>
            </label>
          </div>

          {anonymous && (
            <Alert variant="warning" title="Anonymity cannot be undone">
              Once ballots are cast anonymously there is no record connecting them to
              agencies. Choose this only where secrecy is genuinely required — executive
              elections, for instance, rather than routine resolutions.
            </Alert>
          )}
        </CardContent>
      </Card>

      <SubmitButton size="lg" pendingLabel="Creating…">
        Create vote
      </SubmitButton>
    </form>
  );
}
