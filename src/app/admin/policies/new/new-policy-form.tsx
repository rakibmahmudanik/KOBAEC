"use client";

import { useActionState } from "react";

import { createPolicy, type ContentActionState } from "@/actions/content";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: ContentActionState = { ok: false };

const CATEGORIES = [
  { value: "CODE_OF_CONDUCT", label: "Code of conduct" },
  { value: "STUDENT_RECRUITMENT", label: "Student recruitment" },
  { value: "ADVERTISEMENT", label: "Advertisement" },
  { value: "FINANCIAL", label: "Financial" },
  { value: "REFUND", label: "Refund" },
  { value: "STUDENT_TRANSFER", label: "Student transfer" },
  { value: "DOCUMENT_ETHICS", label: "Document ethics" },
  { value: "UNIVERSITY_COMMUNICATION", label: "University communication" },
  { value: "MEMBER_CONDUCT", label: "Member conduct" },
  { value: "COMPLAINT", label: "Complaint" },
  { value: "DISCIPLINARY", label: "Disciplinary" },
  { value: "GENERAL", label: "General" },
];

export function NewPolicyForm() {
  const [state, formAction] = useActionState(createPolicy, initialState);
  const err = state.errors ?? {};

  return (
    <Card>
      <CardContent className="p-6">
        {state.message && (
          <Alert variant="destructive" className="mb-5">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4" noValidate>
          <Field label="Policy title" htmlFor="title" required error={err.title}>
            <Input
              id="title"
              name="title"
              required
              autoFocus
              placeholder="Student Transfer Policy"
            />
          </Field>

          <Field label="Category" htmlFor="category" required error={err.category}>
            <Select id="category" name="category" defaultValue="GENERAL" required>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Summary"
            htmlFor="summary"
            error={err.summary}
            hint="One sentence describing what the policy governs. Shown in lists and on the public policies page."
          >
            <Textarea id="summary" name="summary" rows={2} />
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
            <Checkbox name="isPublic" className="mt-0.5" />
            <span className="text-sm">
              <span className="font-medium">Publish on the public website</span>
              <span className="mt-0.5 block text-muted-foreground">
                Students, parents and universities can read it in full. Recommended for
                conduct, recruitment and advertising standards — it is what makes
                membership meaningful to outsiders.
              </span>
            </span>
          </label>

          <SubmitButton pendingLabel="Creating…">Create policy</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
