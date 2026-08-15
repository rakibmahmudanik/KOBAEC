"use client";

import { useActionState, useState } from "react";

import {
  issueDisciplinaryAction,
  type DisciplinaryActionState,
} from "@/actions/disciplinary";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";
import { formatDate, humanizeEnum } from "@/lib/utils";

const initialState: DisciplinaryActionState = { ok: false };

const SANCTIONS = [
  {
    value: "NOTICE",
    label: "Notice",
    effect: "A formal record that conduct fell below standard. No appeal right.",
    appeal: null,
  },
  {
    value: "FIRST_WARNING",
    label: "First warning",
    effect: "Recorded permanently on the member's file.",
    appeal: 14,
  },
  {
    value: "FINAL_WARNING",
    label: "Final warning",
    effect: "Any further breach may result in suspension or termination.",
    appeal: 21,
  },
  {
    value: "TEMPORARY_SUSPENSION",
    label: "Temporary suspension",
    effect:
      "Takes effect immediately. The public directory and verification page show the agency as suspended, and portal access is reduced.",
    appeal: 21,
  },
  {
    value: "MEMBERSHIP_TERMINATION",
    label: "Membership termination",
    effect:
      "Takes effect immediately. The agency is removed from the directory, all its user accounts are disabled, and verification reports the membership as terminated.",
    appeal: 30,
  },
];

export function DisciplinaryForm({
  agencies,
  policies,
  defaultAgencyId,
  complaintId,
  priorActions,
}: {
  agencies: { id: string; name: string; membershipId: string | null; status: string }[];
  policies: { id: string; title: string; category: string }[];
  defaultAgencyId?: string;
  complaintId?: string;
  priorActions: {
    id: string;
    referenceNumber: string;
    type: string;
    status: string;
    violation: string;
    effectiveFrom: Date;
  }[];
}) {
  const [state, formAction] = useActionState(issueDisciplinaryAction, initialState);
  const [type, setType] = useState("");

  const err = state.errors ?? {};
  const sanction = SANCTIONS.find((s) => s.value === type);
  const isSevere =
    type === "TEMPORARY_SUSPENSION" || type === "MEMBERSHIP_TERMINATION";

  const hasFinalWarning = priorActions.some(
    (a) => a.type === "FINAL_WARNING" && a.status === "ACTIVE",
  );

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}
      {complaintId && <input type="hidden" name="complaintId" value={complaintId} />}

      {/* Prior record — a sanction issued without it risks being disproportionate. */}
      {priorActions.length > 0 && (
        <Card className="border-amber-200 dark:border-amber-900">
          <CardContent className="p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Prior disciplinary record ({priorActions.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {priorActions.map((action) => (
                <li key={action.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <StatusBadge status={action.type} />
                  <StatusBadge status={action.status} showIcon={false} />
                  <span className="min-w-0 flex-1 truncate">{action.violation}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(action.effectiveFrom)}
                  </span>
                </li>
              ))}
            </ul>
            {hasFinalWarning && (
              <Alert variant="warning" className="mt-4">
                This agency is already under an active final warning. A further breach
                normally warrants suspension or termination rather than another warning.
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field label="Agency" htmlFor="agencyId" required error={err.agencyId}>
            <Select
              id="agencyId"
              name="agencyId"
              required
              defaultValue={defaultAgencyId ?? ""}
            >
              <option value="" disabled>
                Select the agency…
              </option>
              {agencies.map((agency) => (
                <option key={agency.id} value={agency.id}>
                  {agency.name} — {agency.membershipId ?? "no ID"} (
                  {humanizeEnum(agency.status)})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Sanction" htmlFor="type" required error={err.type}>
            <Select
              id="type"
              name="type"
              required
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="" disabled>
                Choose the sanction…
              </option>
              {SANCTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>

          {sanction && (
            <Alert variant={isSevere ? "destructive" : "info"} title={sanction.label}>
              <p>{sanction.effect}</p>
              <p className="mt-1.5">
                {sanction.appeal
                  ? `The agency has ${sanction.appeal} days from the effective date to lodge an appeal.`
                  : "This sanction carries no right of appeal."}
              </p>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field
            label="Violation"
            htmlFor="violation"
            required
            error={err.violation}
            hint="One line, as it will appear in the member's permanent record."
          >
            <Input
              id="violation"
              name="violation"
              required
              placeholder="Submission of a falsified bank statement"
            />
          </Field>

          <Field
            label="Related policy"
            htmlFor="relatedPolicyId"
            error={err.relatedPolicyId}
            hint="Which published standard was breached."
          >
            <Select id="relatedPolicyId" name="relatedPolicyId" defaultValue="">
              <option value="">Not tied to a specific policy</option>
              {policies.map((policy) => (
                <option key={policy.id} value={policy.id}>
                  {policy.title}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Findings"
            htmlFor="description"
            required
            error={err.description}
            hint="What was established, on what evidence, and what the agency said in response. This is the document that has to withstand an appeal."
          >
            <Textarea id="description" name="description" rows={10} required />
          </Field>

          <Field
            label="Decision"
            htmlFor="decision"
            required
            error={err.decision}
            hint="The sanction imposed and its practical effect, stated plainly for the member."
          >
            <Textarea id="decision" name="decision" rows={4} required />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Effective from"
              htmlFor="effectiveFrom"
              error={err.effectiveFrom}
              hint="Defaults to now."
            >
              <Input id="effectiveFrom" name="effectiveFrom" type="date" />
            </Field>

            <Field
              label="Effective until"
              htmlFor="effectiveUntil"
              required={type === "TEMPORARY_SUSPENSION"}
              error={err.effectiveUntil}
              hint={
                type === "TEMPORARY_SUSPENSION"
                  ? "Required. Membership is reinstated automatically on this date."
                  : "Leave blank for an open-ended sanction."
              }
            >
              <Input
                id="effectiveUntil"
                name="effectiveUntil"
                type="date"
                required={type === "TEMPORARY_SUSPENSION"}
              />
            </Field>
          </div>

          <FileUploader
            name="evidence"
            label="Supporting evidence"
            description="The material the findings rest on. Restricted to the handling team and the agency."
            multiple
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          {isSevere && (
            <Alert variant="destructive" className="mb-4" title="This takes effect immediately">
              {type === "MEMBERSHIP_TERMINATION"
                ? "On submission, the agency is removed from the public directory, its user accounts are disabled, and the verification page reports the membership as terminated. Reversal requires a successful appeal."
                : "On submission, the agency is suspended. The public directory and verification page show the suspension immediately. It lifts automatically on the end date you set."}
            </Alert>
          )}

          <label className="flex cursor-pointer items-start gap-3">
            <Checkbox id="confirm" name="confirm" required className="mt-0.5" />
            <span className="text-sm">
              I am authorised to issue this sanction under the Disciplinary Policy, the
              agency has had an opportunity to respond, and the findings above are
              supported by the evidence on file.
            </span>
          </label>
          {err.confirm && (
            <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
              {err.confirm[0]}
            </p>
          )}
        </CardContent>
      </Card>

      <SubmitButton
        size="lg"
        variant={isSevere ? "destructive" : "default"}
        pendingLabel="Issuing…"
      >
        Issue {sanction?.label.toLowerCase() ?? "sanction"}
      </SubmitButton>
    </form>
  );
}
