"use client";

import { useActionState, useState } from "react";

import { submitComplaint, type ComplaintActionState } from "@/actions/complaints";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: ComplaintActionState = { ok: false };

const CATEGORIES = [
  { value: "STUDENT_POACHING", label: "Student poaching", severity: "High" },
  { value: "FALSE_ADVERTISEMENT", label: "False advertisement", severity: "Medium" },
  { value: "PAYMENT_DISPUTE", label: "Payment dispute", severity: "High" },
  { value: "MEMBER_MISCONDUCT", label: "Member misconduct", severity: "High" },
  { value: "UNIVERSITY_ISSUE", label: "University issue", severity: "Medium" },
  { value: "POLICY_VIOLATION", label: "Policy violation", severity: "Medium" },
  { value: "DOCUMENT_FRAUD", label: "Document fraud", severity: "Critical" },
  { value: "STUDENT_TRANSFER_ISSUE", label: "Student transfer issue", severity: "Medium" },
  { value: "OTHER", label: "Other", severity: "Low" },
];

export function ComplaintForm({
  agencies,
}: {
  agencies: { id: string; name: string; membershipId: string | null; city: string }[];
}) {
  const [state, formAction] = useActionState(submitComplaint, initialState);
  const [category, setCategory] = useState("");
  const [nonMember, setNonMember] = useState(false);

  const err = state.errors ?? {};
  const selected = CATEGORIES.find((c) => c.value === category);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Who is the complaint against?</h2>

          {!nonMember ? (
            <Field
              label="Member agency"
              htmlFor="respondentAgencyId"
              required
              error={err.respondentAgencyId}
            >
              <Select id="respondentAgencyId" name="respondentAgencyId" defaultValue="">
                <option value="" disabled>
                  Select the agency…
                </option>
                {agencies.map((agency) => (
                  <option key={agency.id} value={agency.id}>
                    {agency.name} — {agency.membershipId ?? "no ID"} ({agency.city})
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field
              label="Name of the party"
              htmlFor="respondentName"
              required
              error={err.respondentName}
              hint="KOBAEC has no authority over non-members, but the report is still recorded."
            >
              <Input id="respondentName" name="respondentName" />
            </Field>
          )}

          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <Checkbox
              className="mt-0.5"
              checked={nonMember}
              onCheckedChange={(checked) => setNonMember(checked === true)}
            />
            <span>The agency is not a KOBAEC member, or is not listed above</span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">What happened?</h2>

          <Field label="Category" htmlFor="category" required error={err.category}>
            <Select
              id="category"
              name="category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="" disabled>
                Choose the closest category…
              </option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>

          {selected && (
            <Alert variant={selected.severity === "Critical" ? "destructive" : "info"}>
              This category is treated as <strong>{selected.severity.toLowerCase()}</strong>{" "}
              severity.
              {selected.severity === "Critical" &&
                " Credible evidence of document fraud can result in immediate suspension pending investigation."}
            </Alert>
          )}

          <Field label="Subject" htmlFor="subject" required error={err.subject}>
            <Input
              id="subject"
              name="subject"
              required
              placeholder="Student approached directly while under our representation"
            />
          </Field>

          <Field
            label="What happened"
            htmlFor="description"
            required
            error={err.description}
            hint="Dates, amounts, names, what was said. Specifics are what make a complaint investigable."
          >
            <Textarea id="description" name="description" rows={10} required />
          </Field>

          <Field label="Date of the incident" htmlFor="incidentDate" error={err.incidentDate}>
            <Input
              id="incidentDate"
              name="incidentDate"
              type="date"
              className="sm:max-w-[220px]"
            />
          </Field>

          <Field
            label="What outcome are you seeking?"
            htmlFor="requestedResolution"
            error={err.requestedResolution}
            hint="An apology, a refund, a policy ruling, disciplinary action — say what would resolve this."
          >
            <Textarea id="requestedResolution" name="requestedResolution" rows={3} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Evidence</h2>
          <FileUploader
            name="evidence"
            label="Attach supporting evidence"
            description="Messages, receipts, contracts, screenshots. PDF, image or Office file, max 4 MB total per submission."
            multiple
          />
          <p className="text-xs text-muted-foreground">
            Evidence is visible to the KOBAEC handling team and to the agency complained
            of. Every download is recorded in the audit log.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
            <p>I confirm that:</p>
            <ul className="mt-2 space-y-1.5">
              <li>— The account above is true to the best of my knowledge.</li>
              <li>
                — I understand the substance of this complaint will be given to the agency
                concerned so they can respond.
              </li>
              <li>
                — I am authorised to file this complaint on behalf of my agency, and will
                cooperate with the investigation.
              </li>
              <li>
                — I understand that a knowingly false complaint is itself a breach of the
                Code of Conduct.
              </li>
            </ul>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-3">
            <Checkbox id="declaration" name="declaration" required className="mt-0.5" />
            <span className="text-sm">I have read and accept the declaration above.</span>
          </label>
          {err.declaration && (
            <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
              {err.declaration[0]}
            </p>
          )}
        </CardContent>
      </Card>

      <SubmitButton size="lg" pendingLabel="Filing…">
        File complaint
      </SubmitButton>
    </form>
  );
}
