"use client";

import { useActionState, useState } from "react";

import { saveVisaArticle, type VisaActionState } from "@/actions/visa";
import { VISA_CATEGORIES, URGENT_VISA_CATEGORIES } from "@/lib/visa-categories";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: VisaActionState = { ok: false };

export function VisaArticleForm({
  article,
}: {
  article?: {
    id: string;
    title: string;
    category: string;
    summary: string | null;
    content: string;
    isPinned: boolean;
    isPublished: boolean;
  };
}) {
  const [state, formAction] = useActionState(saveVisaArticle, initialState);
  const [category, setCategory] = useState(article?.category ?? "");
  const [publish, setPublish] = useState(article?.isPublished ?? false);

  const err = state.errors ?? {};
  const willNotify = publish && !article?.isPublished && URGENT_VISA_CATEGORIES.includes(category);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {article && <input type="hidden" name="articleId" value={article.id} />}

      {state.message && <Alert variant="destructive">{state.message}</Alert>}

      <Card>
        <CardContent className="space-y-4 p-6">
          <Field label="Title" htmlFor="title" required error={err.title}>
            <Input
              id="title"
              name="title"
              required
              autoFocus
              defaultValue={article?.title}
              placeholder="D-4 financial proof requirement for 2026 intakes"
            />
          </Field>

          <Field label="Category" htmlFor="category" required error={err.category}>
            <Select
              id="category"
              name="category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="" disabled>
                Choose a category…
              </option>
              {VISA_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label} — {c.blurb}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Summary"
            htmlFor="summary"
            error={err.summary}
            hint="One or two sentences. Shown in the list and in any notification."
          >
            <Textarea
              id="summary"
              name="summary"
              rows={2}
              defaultValue={article?.summary ?? ""}
            />
          </Field>

          <Field
            label="Article"
            htmlFor="content"
            required
            error={err.content}
            hint="Supports ## headings, - bullet lists, 1. numbered lists and **bold**. State dates and amounts precisely — members will quote this to students."
          >
            <Textarea
              id="content"
              name="content"
              rows={18}
              required
              defaultValue={article?.content}
            />
          </Field>

          <FileUploader
            name="attachment"
            label="Source document (optional)"
            description="The embassy notice or official circular this article is based on."
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-6">
          <label className="flex cursor-pointer items-start gap-3">
            <Checkbox
              name="isPinned"
              defaultChecked={article?.isPinned}
              className="mt-0.5"
            />
            <span className="text-sm">
              <span className="font-medium">Pin to the top of the category</span>
              <span className="mt-0.5 block text-muted-foreground">
                For the article members should read first.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3">
            <Checkbox
              name="publishNow"
              defaultChecked={article?.isPublished}
              className="mt-0.5"
              onCheckedChange={(checked) => setPublish(checked === true)}
            />
            <span className="text-sm">
              <span className="font-medium">Published</span>
              <span className="mt-0.5 block text-muted-foreground">
                Visible to every member agency. Leave off to keep it as a draft.
              </span>
            </span>
          </label>

          {willNotify && (
            <Alert variant="warning" title="This will notify every member agency">
              Publishing in an embassy, immigration or issuance-number category sends an
              in-app notification to the whole membership — procedural changes learned late
              cost students appointments. Routine categories publish silently.
            </Alert>
          )}
        </CardContent>
      </Card>

      <SubmitButton size="lg" pendingLabel="Saving…">
        {article ? "Save article" : publish ? "Publish article" : "Save draft"}
      </SubmitButton>
    </form>
  );
}
