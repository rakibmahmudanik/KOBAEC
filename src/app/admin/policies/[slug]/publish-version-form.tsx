"use client";

import { useActionState, useState } from "react";

import { publishPolicyVersion, type PolicyActionState } from "@/actions/policies";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: PolicyActionState = { ok: false };

export function PublishVersionForm({
  policyId,
  policyTitle,
  currentVersion,
  currentContent,
}: {
  policyId: string;
  policyTitle: string;
  currentVersion: string | null;
  currentContent: string;
}) {
  const [state, formAction] = useActionState(publishPolicyVersion, initialState);
  const [requiresAck, setRequiresAck] = useState(false);
  const err = state.errors ?? {};

  return (
    <Card>
      <CardHeader>
        <CardTitle>Publish a new version</CardTitle>
        <p className="text-sm text-muted-foreground">
          {currentVersion
            ? `Version ${currentVersion} will be marked superseded and archived. Acceptances recorded against it stay intact.`
            : "This will be the first published version of this policy."}
        </p>
      </CardHeader>

      <CardContent>
        {state.message && (
          <Alert variant={state.ok ? "success" : "destructive"} className="mb-5">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4" noValidate>
          <input type="hidden" name="policyId" value={policyId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Version label"
              htmlFor="version"
              required
              error={err.version}
              hint={currentVersion ? `Current is ${currentVersion}` : "e.g. 1.0"}
            >
              <Input id="version" name="version" required placeholder="2.0" />
            </Field>

            <Field
              label="Effective from"
              htmlFor="effectiveAt"
              error={err.effectiveAt}
              hint="Leave blank to take effect on publication."
            >
              <Input id="effectiveAt" name="effectiveAt" type="date" />
            </Field>
          </div>

          <Field
            label="Change summary"
            htmlFor="changeSummary"
            error={err.changeSummary}
            hint="Shown to members alongside the acknowledgement request. Say what actually changed."
          >
            <Textarea id="changeSummary" name="changeSummary" rows={2} />
          </Field>

          <Field
            label="Policy content"
            htmlFor="content"
            required
            error={err.content}
            hint="Supports ## headings, - bullet lists, 1. numbered lists and **bold**."
          >
            <Textarea
              id="content"
              name="content"
              rows={20}
              required
              defaultValue={currentContent}
              className="font-mono text-xs"
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
            <Checkbox
              name="requiresAcknowledgement"
              className="mt-0.5"
              onCheckedChange={(checked) => setRequiresAck(checked === true)}
            />
            <span className="text-sm">
              <span className="font-medium">Require every member agency to acknowledge</span>
              <span className="mt-0.5 block text-muted-foreground">
                Owners are notified by email and in-app, and unacknowledged agencies fall
                out of good standing until they accept.
              </span>
            </span>
          </label>

          {requiresAck && (
            <Field
              label="Acknowledgement deadline"
              htmlFor="acknowledgementDeadline"
              error={err.acknowledgementDeadline}
              hint="Optional. Shown to members and used to flag overdue acknowledgements."
              className="sm:max-w-xs"
            >
              <Input
                id="acknowledgementDeadline"
                name="acknowledgementDeadline"
                type="date"
              />
            </Field>
          )}

          <Alert variant="warning" title="Publishing is not reversible">
            Once published, this version becomes the text members are held to and the text
            they accept. Correcting it means publishing a further version — the record of
            what was in force, and when, is permanent.
          </Alert>

          <SubmitButton size="lg" pendingLabel="Publishing…">
            Publish {policyTitle} version
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
