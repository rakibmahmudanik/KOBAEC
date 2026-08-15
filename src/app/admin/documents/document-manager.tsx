"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload, Pencil, Trash2 } from "lucide-react";

import {
  uploadLibraryDocument,
  updateLibraryDocument,
  deleteLibraryDocument,
  type DocumentActionState,
} from "@/actions/documents";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: DocumentActionState = { ok: false };

export const LIBRARY_CATEGORIES = [
  "KOBAEC_POLICIES",
  "MEMBERSHIP_DOCUMENTS",
  "AGREEMENTS",
  "STUDENT_TEMPLATES",
  "UNIVERSITY_DOCUMENTS",
  "MEETING_MINUTES",
  "OFFICIAL_LETTERS",
  "COMPLAINT_FORMS",
  "ORGANIZATION_FORMS",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  KOBAEC_POLICIES: "KOBAEC policies",
  MEMBERSHIP_DOCUMENTS: "Membership documents",
  AGREEMENTS: "Agreements",
  STUDENT_TEMPLATES: "Student templates",
  UNIVERSITY_DOCUMENTS: "University documents",
  MEETING_MINUTES: "Meeting minutes",
  OFFICIAL_LETTERS: "Official letters",
  COMPLAINT_FORMS: "Complaint forms",
  ORGANIZATION_FORMS: "Organisation forms",
};

const SCOPES = [
  { value: "ALL_MEMBERS", label: "All active members" },
  { value: "EXECUTIVE_ONLY", label: "Executive committee only" },
  { value: "ADMINS_ONLY", label: "KOBAEC staff only" },
];

/** Upload panel, collapsed until needed so the library stays the main view. */
export function DocumentUploader({
  supersedeOptions,
}: {
  supersedeOptions: { id: string; title: string; version: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(uploadLibraryDocument, initialState);
  const [scope, setScope] = useState("ALL_MEMBERS");

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      setOpen(false);
    } else {
      toast.error(state.message);
    }
  }, [state]);

  if (!open) {
    return (
      <div className="mb-5 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Upload className="size-4" />
          Upload document
        </Button>
      </div>
    );
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Upload a document</CardTitle>
      </CardHeader>
      <CardContent>
        {state.message && !state.ok && (
          <Alert variant="destructive" className="mb-4">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <Field
            label="File"
            htmlFor="document"
            required
            error={state.errors?.document}
            hint="PDF, Word, Excel or image, up to 10 MB."
          >
            <Input
              id="document"
              name="document"
              type="file"
              required
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="title" required error={state.errors?.title}>
              <Input id="title" name="title" required />
            </Field>

            <Field
              label="Category"
              htmlFor="category"
              required
              error={state.errors?.category}
            >
              <Select id="category" name="category" defaultValue="ORGANIZATION_FORMS">
                {LIBRARY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Version" htmlFor="version" error={state.errors?.version}>
              <Input id="version" name="version" defaultValue="1.0" />
            </Field>

            <Field
              label="Who may download"
              htmlFor="audienceScope"
              required
              error={state.errors?.audienceScope}
            >
              <Select
                id="audienceScope"
                name="audienceScope"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
              >
                {SCOPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Description" htmlFor="description" error={state.errors?.description}>
            <Textarea
              id="description"
              name="description"
              rows={2}
              placeholder="What it is and when a member would need it."
            />
          </Field>

          {supersedeOptions.length > 0 && (
            <Field
              label="Replaces an existing document"
              htmlFor="supersedesId"
              hint="Chains this upload to the earlier revision instead of overwriting it — old links keep working."
            >
              <Select id="supersedesId" name="supersedesId" defaultValue="">
                <option value="">Nothing — this is a new document</option>
                {supersedeOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (v{d.version})
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <div className="space-y-2.5 rounded-lg border border-border p-4">
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="isPublic"
                disabled={scope !== "ALL_MEMBERS"}
                className="mt-0.5 size-4 rounded border-input"
              />
              <span>
                <span className="font-medium">Downloadable by the public</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Anyone with the link can download it, no sign-in. Only available when the
                  audience is all members.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="notifyMembers"
                disabled={scope !== "ALL_MEMBERS"}
                className="mt-0.5 size-4 rounded border-input"
              />
              <span>
                <span className="font-medium">Notify every member agency</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Sends an in-app notification to all active member accounts.
                </span>
              </span>
            </label>
          </div>

          <div className="flex gap-2">
            <SubmitButton pendingLabel="Uploading…">Upload</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/** Edit / remove controls on a library card. */
export function DocumentActions({
  document,
  canDelete,
}: {
  document: {
    id: string;
    title: string;
    description: string | null;
    audienceScope: string;
    isPublic: boolean;
  };
  canDelete: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [updateState, updateAction] = useActionState(updateLibraryDocument, initialState);
  const [deleteState, deleteAction] = useActionState(deleteLibraryDocument, initialState);

  useEffect(() => {
    for (const state of [updateState, deleteState]) {
      if (!state.message) continue;
      if (state.ok) {
        toast.success(state.message);
        setEditing(false);
      } else {
        toast.error(state.message);
      }
    }
  }, [updateState, deleteState]);

  if (editing) {
    return (
      <form
        action={updateAction}
        className="mt-3 w-full space-y-3 rounded-lg border border-border bg-muted/30 p-3"
      >
        <input type="hidden" name="documentId" value={document.id} />

        <Field label="Title" htmlFor={`t-${document.id}`} required error={updateState.errors?.title}>
          <Input id={`t-${document.id}`} name="title" defaultValue={document.title} required />
        </Field>

        <Field label="Description" htmlFor={`d-${document.id}`}>
          <Textarea
            id={`d-${document.id}`}
            name="description"
            rows={2}
            defaultValue={document.description ?? ""}
          />
        </Field>

        <Field label="Who may download" htmlFor={`s-${document.id}`}>
          <Select
            id={`s-${document.id}`}
            name="audienceScope"
            defaultValue={document.audienceScope}
          >
            {SCOPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>

        <label className="flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            name="isPublic"
            defaultChecked={document.isPublic}
            className="size-4 rounded border-input"
          />
          Downloadable by the public
        </label>

        <div className="flex gap-2">
          <SubmitButton size="sm" pendingLabel="Saving…">
            Save
          </SubmitButton>
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <span className="flex shrink-0 gap-1">
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        <Pencil className="size-3.5" />
        <span className="sr-only">Edit {document.title}</span>
      </Button>

      {canDelete && (
        <ConfirmationDialog
          trigger={
            <Button variant="ghost" size="sm">
              <Trash2 className="size-3.5" />
              <span className="sr-only">Remove {document.title}</span>
            </Button>
          }
          title={`Remove "${document.title}"`}
          warning="The file is deleted from storage and members lose access immediately. Existing download links stop working. The audit entry is kept."
          confirmLabel="Remove document"
          destructive
          requireReason
          reasonLabel="Reason"
          action={deleteAction}
          hiddenFields={{ documentId: document.id }}
        />
      )}
    </span>
  );
}
