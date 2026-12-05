"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertTriangle, FileText } from "lucide-react";

import { acceptPolicyVersion, type PolicyActionState } from "@/actions/policies";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: PolicyActionState = { ok: false };

export function AcceptPolicyCard({
  versionId,
  title,
  category,
  version,
  slug,
  changeSummary,
  publishedAt,
  effectiveAt,
  deadlineLabel,
  deadlineOverdue,
  canAccept,
}: {
  versionId: string;
  title: string;
  category: string;
  version: string;
  slug: string;
  changeSummary: string | null;
  publishedAt: string | null;
  effectiveAt: string | null;
  deadlineLabel: string | null;
  deadlineOverdue: boolean;
  canAccept: boolean;
}) {
  const [state, formAction] = useActionState(acceptPolicyVersion, initialState);

  // Once accepted the card reports the outcome instead of re-rendering the form.
  if (state.ok && state.message) {
    return (
      <Card className="border-emerald-200 dark:border-emerald-900">
        <CardContent className="p-5">
          <Alert variant="success" title="Acceptance recorded">
            {state.message}
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={deadlineOverdue ? "border-red-200 dark:border-red-900" : "border-amber-200 dark:border-amber-900"}>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{category}</Badge>
          <Badge variant="warning">Version {version}</Badge>
          {deadlineLabel && (
            <Badge variant={deadlineOverdue ? "danger" : "warning"}>
              <AlertTriangle className="size-3" aria-hidden="true" />
              {deadlineLabel}
            </Badge>
          )}
        </div>

        <h3 className="mt-3 text-base font-semibold">{title}</h3>

        {changeSummary && (
          <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              What changed in this version
            </p>
            <p className="mt-1 text-sm">{changeSummary}</p>
          </div>
        )}

        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
          {publishedAt && (
            <div className="flex gap-1.5">
              <dt>Published</dt>
              <dd className="font-medium text-foreground">{publishedAt}</dd>
            </div>
          )}
          {effectiveAt && (
            <div className="flex gap-1.5">
              <dt>Effective</dt>
              <dd className="font-medium text-foreground">{effectiveAt}</dd>
            </div>
          )}
        </dl>

        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link href={`/portal/policies/${slug}`}>
            <FileText className="size-3.5" />
            Read the full policy
          </Link>
        </Button>

        {state.message && !state.ok && (
          <Alert variant="destructive" className="mt-4">
            {state.message}
          </Alert>
        )}

        {canAccept ? (
          <form action={formAction} className="mt-5 border-t border-border pt-4">
            <input type="hidden" name="policyVersionId" value={versionId} />

            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox name="confirm" required className="mt-0.5" />
              <span className="text-sm">
                I have read and agree to <strong>{title}</strong> version {version} on
                behalf of my agency, and I understand this acceptance is recorded with my
                name, the date and time, and my IP address.
              </span>
            </label>

            {state.errors?.confirm && (
              <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
                {state.errors.confirm[0]}
              </p>
            )}

            <SubmitButton className="mt-4" pendingLabel="Recording acceptance…">
              Accept this policy
            </SubmitButton>
          </form>
        ) : (
          <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">
            Acceptance must be recorded by the agency owner account.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
