"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";

import { saveUniversity, type UniversityActionState } from "@/actions/universities";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: UniversityActionState = { ok: false };

export type UniversityFormValues = {
  id?: string;
  name?: string;
  koreanName?: string | null;
  city?: string;
  website?: string | null;
  partnerStatus?: string;
  description?: string | null;
  intakeMonths?: string[];
  applicationDeadline?: string | null;
  tuitionRange?: string | null;
  requirements?: string | null;
  visaType?: string | null;
  ieltsRequirement?: string | null;
  topikRequirement?: string | null;
  studyGapPolicy?: string | null;
  requiredDocuments?: string | null;
  applicationInstructions?: string | null;
  contactPerson?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  internalNotes?: string | null;
};

export function UniversityForm({ university }: { university?: UniversityFormValues }) {
  const [state, formAction] = useActionState(saveUniversity, initialState);
  const err = state.errors ?? {};
  const isEdit = Boolean(university?.id);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {university?.id && (
        <input type="hidden" name="universityId" value={university.id} />
      )}

      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Identity</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="University name" htmlFor="name" required error={err.name}>
              <Input
                id="name"
                name="name"
                required
                defaultValue={university?.name}
                placeholder="Kyung Hee University"
              />
            </Field>

            <Field label="Korean name" htmlFor="koreanName" error={err.koreanName}>
              <Input
                id="koreanName"
                name="koreanName"
                defaultValue={university?.koreanName ?? ""}
                placeholder="경희대학교"
              />
            </Field>

            <Field label="City" htmlFor="city" required error={err.city}>
              <Input id="city" name="city" required defaultValue={university?.city} />
            </Field>

            <Field label="Website" htmlFor="website" error={err.website}>
              <Input
                id="website"
                name="website"
                type="url"
                defaultValue={university?.website ?? ""}
                placeholder="https://"
              />
            </Field>
          </div>

          <Field
            label="Partner status"
            htmlFor="partnerStatus"
            required
            error={err.partnerStatus}
            hint="Blacklisted institutions are flagged prominently to members."
          >
            <Select
              id="partnerStatus"
              name="partnerStatus"
              required
              defaultValue={university?.partnerStatus ?? "NOT_PARTNER"}
            >
              <option value="OFFICIAL_PARTNER">Official partner</option>
              <option value="APPLIED_THROUGH_AGENCY">Applied through agency</option>
              <option value="NOT_PARTNER">Not a partner</option>
              <option value="BLACKLISTED">Blacklisted</option>
            </Select>
          </Field>

          <Field
            label="Description"
            htmlFor="description"
            error={err.description}
            hint="Supports ## headings, - lists and **bold**."
          >
            <Textarea
              id="description"
              name="description"
              rows={4}
              defaultValue={university?.description ?? ""}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Entry requirements</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Intake months"
              htmlFor="intakeMonths"
              error={err.intakeMonths}
              hint="Comma-separated, e.g. March, September"
            >
              <Input
                id="intakeMonths"
                name="intakeMonths"
                defaultValue={university?.intakeMonths?.join(", ") ?? ""}
                placeholder="March, September"
              />
            </Field>

            <Field
              label="Application deadline"
              htmlFor="applicationDeadline"
              error={err.applicationDeadline}
            >
              <Input
                id="applicationDeadline"
                name="applicationDeadline"
                defaultValue={university?.applicationDeadline ?? ""}
                placeholder="Six weeks before intake"
              />
            </Field>

            <Field label="Visa type" htmlFor="visaType" error={err.visaType}>
              <Input
                id="visaType"
                name="visaType"
                defaultValue={university?.visaType ?? ""}
                placeholder="D-2 / D-4"
              />
            </Field>

            <Field label="Tuition range" htmlFor="tuitionRange" error={err.tuitionRange}>
              <Input
                id="tuitionRange"
                name="tuitionRange"
                defaultValue={university?.tuitionRange ?? ""}
                placeholder="KRW 3,500,000 – 4,800,000 per semester"
              />
            </Field>

            <Field label="IELTS requirement" htmlFor="ieltsRequirement" error={err.ieltsRequirement}>
              <Input
                id="ieltsRequirement"
                name="ieltsRequirement"
                defaultValue={university?.ieltsRequirement ?? ""}
                placeholder="5.5 overall for EAP entry"
              />
            </Field>

            <Field label="TOPIK requirement" htmlFor="topikRequirement" error={err.topikRequirement}>
              <Input
                id="topikRequirement"
                name="topikRequirement"
                defaultValue={university?.topikRequirement ?? ""}
                placeholder="Level 3 for degree entry"
              />
            </Field>
          </div>

          <Field
            label="Study gap policy"
            htmlFor="studyGapPolicy"
            error={err.studyGapPolicy}
            hint="The single most common reason a Bangladeshi application is refused — be precise."
          >
            <Input
              id="studyGapPolicy"
              name="studyGapPolicy"
              defaultValue={university?.studyGapPolicy ?? ""}
              placeholder="Maximum 3 years for bachelor entry, 5 years for master's"
            />
          </Field>

          <Field
            label="Additional requirements"
            htmlFor="requirements"
            error={err.requirements}
          >
            <Textarea
              id="requirements"
              name="requirements"
              rows={4}
              defaultValue={university?.requirements ?? ""}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-semibold">Applying</h2>

          <Field
            label="Required documents"
            htmlFor="requiredDocuments"
            error={err.requiredDocuments}
            hint="One per line as a - list."
          >
            <Textarea
              id="requiredDocuments"
              name="requiredDocuments"
              rows={6}
              defaultValue={university?.requiredDocuments ?? ""}
            />
          </Field>

          <Field
            label="Application instructions"
            htmlFor="applicationInstructions"
            error={err.applicationInstructions}
            hint="The procedure a member agency should follow, in order."
          >
            <Textarea
              id="applicationInstructions"
              name="applicationInstructions"
              rows={6}
              defaultValue={university?.applicationInstructions ?? ""}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Contact person" htmlFor="contactPerson" error={err.contactPerson}>
              <Input
                id="contactPerson"
                name="contactPerson"
                defaultValue={university?.contactPerson ?? ""}
              />
            </Field>

            <Field label="Contact email" htmlFor="contactEmail" error={err.contactEmail}>
              <Input
                id="contactEmail"
                name="contactEmail"
                type="email"
                defaultValue={university?.contactEmail ?? ""}
              />
            </Field>

            <Field label="Contact phone" htmlFor="contactPhone" error={err.contactPhone}>
              <Input
                id="contactPhone"
                name="contactPhone"
                defaultValue={university?.contactPhone ?? ""}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-200 dark:border-amber-900">
        <CardContent className="space-y-3 p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
            Internal notes
          </h2>

          <Alert variant="warning">
            KOBAEC staff and executives only. This field is excluded from the member query
            entirely, so it cannot leak through the portal — but it will appear in a
            database export, so write it as you would a minuted assessment.
          </Alert>

          <Field label="Notes" htmlFor="internalNotes" error={err.internalNotes}>
            <Textarea
              id="internalNotes"
              name="internalNotes"
              rows={5}
              defaultValue={university?.internalNotes ?? ""}
              placeholder="Responsiveness, admission reliability, known issues with document handling…"
            />
          </Field>
        </CardContent>
      </Card>

      <SubmitButton size="lg" pendingLabel="Saving…">
        {isEdit ? "Save changes" : "Add university"}
      </SubmitButton>
    </form>
  );
}
