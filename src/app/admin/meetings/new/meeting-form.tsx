"use client";

import { useActionState, useState } from "react";

import { createMeeting, type MeetingActionState } from "@/actions/meetings";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MeetingActionState = { ok: false };

export function MeetingForm() {
  const [state, formAction] = useActionState(createMeeting, initialState);
  const [notify, setNotify] = useState(true);
  const err = state.errors ?? {};

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field label="Meeting title" htmlFor="title" required error={err.title}>
            <Input
              id="title"
              name="title"
              required
              autoFocus
              placeholder="Annual General Meeting 2026"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Meeting type" htmlFor="type" required error={err.type}>
              <Select id="type" name="type" defaultValue="GENERAL" required>
                <option value="GENERAL">General meeting</option>
                <option value="EXECUTIVE">Executive meeting</option>
                <option value="EMERGENCY">Emergency meeting</option>
                <option value="COMMITTEE">Committee meeting</option>
              </Select>
            </Field>

            <Field
              label="Audience"
              htmlFor="audienceScope"
              required
              error={err.audienceScope}
            >
              <Select id="audienceScope" name="audienceScope" defaultValue="ALL_MEMBERS" required>
                <option value="ALL_MEMBERS">All member agencies</option>
                <option value="EXECUTIVE_ONLY">Executive committee only</option>
                <option value="ADMINS_ONLY">Administrators only</option>
              </Select>
            </Field>

            <Field
              label="Starts"
              htmlFor="scheduledAt"
              required
              error={err.scheduledAt}
              hint="Bangladesh Standard Time"
            >
              <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required />
            </Field>

            <Field label="Ends (optional)" htmlFor="endsAt" error={err.endsAt}>
              <Input id="endsAt" name="endsAt" type="datetime-local" />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Location"
              htmlFor="location"
              error={err.location}
              hint="Physical venue, if any"
            >
              <Input id="location" name="location" placeholder="KOBAEC Secretariat, Dhaka" />
            </Field>

            <Field
              label="Online meeting link"
              htmlFor="onlineMeetingUrl"
              error={err.onlineMeetingUrl}
              hint="Zoom, Meet or Teams URL"
            >
              <Input
                id="onlineMeetingUrl"
                name="onlineMeetingUrl"
                type="url"
                placeholder="https://"
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field
            label="Description"
            htmlFor="description"
            error={err.description}
            hint="Purpose and context. Supports ## headings, - lists and **bold**."
          >
            <Textarea id="description" name="description" rows={4} />
          </Field>

          <Field
            label="Agenda"
            htmlFor="agenda"
            error={err.agenda}
            hint="Numbered items work well — 1. Opening, 2. Treasurer's report…"
          >
            <Textarea id="agenda" name="agenda" rows={8} />
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
            <Checkbox
              name="notifyNow"
              defaultChecked
              className="mt-0.5"
              onCheckedChange={(checked) => setNotify(checked === true)}
            />
            <span className="text-sm">
              <span className="font-medium">Notify the audience now</span>
              <span className="mt-0.5 block text-muted-foreground">
                Sends an in-app notification and an email with the date, location and a
                link to confirm attendance.
              </span>
            </span>
          </label>

          {!notify && (
            <Alert variant="info">
              The meeting is created but nobody is told. Useful for provisional dates —
              remember to announce it later.
            </Alert>
          )}
        </CardContent>
      </Card>

      <SubmitButton size="lg" pendingLabel="Scheduling…">
        Schedule meeting
      </SubmitButton>
    </form>
  );
}
