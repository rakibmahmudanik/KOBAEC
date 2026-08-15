"use client";

import { useActionState, useState } from "react";

import { createAnnouncement, type ContentActionState } from "@/actions/content";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: ContentActionState = { ok: false };

export function AnnouncementForm({ canPublish }: { canPublish: boolean }) {
  const [state, formAction] = useActionState(createAnnouncement, initialState);
  const [priority, setPriority] = useState("GENERAL");
  const [publishNow, setPublishNow] = useState(false);

  const err = state.errors ?? {};
  const willEmail = publishNow && (priority === "URGENT" || priority === "IMPORTANT");

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field label="Title" htmlFor="title" required error={err.title}>
            <Input id="title" name="title" required autoFocus />
          </Field>

          <Field
            label="Summary"
            htmlFor="summary"
            error={err.summary}
            hint="One or two sentences. Shown in lists, notifications and the email."
          >
            <Textarea id="summary" name="summary" rows={2} />
          </Field>

          <Field
            label="Content"
            htmlFor="content"
            required
            error={err.content}
            hint="Supports ## headings, - bullet lists, 1. numbered lists and **bold**."
          >
            <Textarea id="content" name="content" rows={12} required />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Priority" htmlFor="priority" error={err.priority}>
              <Select
                id="priority"
                name="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="URGENT">Urgent</option>
                <option value="IMPORTANT">Important</option>
                <option value="GENERAL">General</option>
                <option value="INFORMATION">Information</option>
              </Select>
            </Field>

            <Field label="Category" htmlFor="category" error={err.category}>
              <Select id="category" name="category" defaultValue="ORGANIZATION">
                <option value="EMBASSY">Embassy</option>
                <option value="IMMIGRATION">Immigration</option>
                <option value="UNIVERSITY">University</option>
                <option value="VISA">Visa</option>
                <option value="ORGANIZATION">Organisation</option>
                <option value="MEETING">Meeting</option>
                <option value="POLICY">Policy</option>
                <option value="MEMBERSHIP">Membership</option>
              </Select>
            </Field>

            <Field label="Audience" htmlFor="audienceScope" error={err.audienceScope}>
              <Select id="audienceScope" name="audienceScope" defaultValue="ALL_MEMBERS">
                <option value="ALL_MEMBERS">All member agencies</option>
                <option value="EXECUTIVE_ONLY">Executive committee only</option>
                <option value="ADMINS_ONLY">Admins only</option>
              </Select>
            </Field>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox name="isPublic" className="mt-0.5" />
              <span className="text-sm">
                <span className="font-medium">Also publish to the public news page</span>
                <span className="mt-0.5 block text-muted-foreground">
                  Visible to anyone on the KOBAEC website, including students and
                  universities.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox name="isPinned" className="mt-0.5" />
              <span className="text-sm">
                <span className="font-medium">Pin to the top of the list</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox
                name="publishNow"
                className="mt-0.5"
                disabled={!canPublish}
                onCheckedChange={(checked) => setPublishNow(checked === true)}
              />
              <span className="text-sm">
                <span className="font-medium">Publish immediately</span>
                <span className="mt-0.5 block text-muted-foreground">
                  {canPublish
                    ? "Members are notified as soon as this is saved. Leave off to save as a draft."
                    : "You do not hold the announcements.publish permission — this will save as a draft."}
                </span>
              </span>
            </label>
          </div>

          {willEmail && (
            <Alert variant="warning" title="This will send email">
              {priority === "URGENT" ? "Urgent" : "Important"} notices are emailed to every
              recipient in the selected audience in addition to the in-app notification.
            </Alert>
          )}
        </CardContent>
      </Card>

      <SubmitButton size="lg" pendingLabel="Saving…">
        {publishNow ? "Publish announcement" : "Save draft"}
      </SubmitButton>
    </form>
  );
}
