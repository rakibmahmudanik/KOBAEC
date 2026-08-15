"use client";

import { useActionState } from "react";

import { createDiscussion, type DiscussionActionState } from "@/actions/discussions";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: DiscussionActionState = { ok: false };

export function NewDiscussionForm({
  categories,
}: {
  categories: { id: string; name: string; description: string | null }[];
}) {
  const [state, formAction] = useActionState(createDiscussion, initialState);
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
          <Field label="Category" htmlFor="categoryId" required error={err.categoryId}>
            <Select id="categoryId" name="categoryId" required defaultValue="">
              <option value="" disabled>
                Choose a category…
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.description ? ` — ${category.description}` : ""}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Title"
            htmlFor="title"
            required
            error={err.title}
            hint="Be specific — “D-4 financial proof amount changed for 2026 intake” beats “visa question”."
          >
            <Input id="title" name="title" required autoFocus />
          </Field>

          <Field label="Post" htmlFor="body" required error={err.body}>
            <Textarea id="body" name="body" rows={10} required />
          </Field>

          <FileUploader
            name="attachment"
            label="Attach a document (optional)"
            description="Embassy notices, forms or screenshots. PDF, image or Office file, max 10 MB."
          />

          <Alert variant="info">
            Do not post a student&apos;s personal documents or identifiable details. The
            Document Ethics Policy applies to what you share here.
          </Alert>

          <SubmitButton pendingLabel="Posting…">Post discussion</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
