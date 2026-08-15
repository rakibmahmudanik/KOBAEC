"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";

import {
  uploadUniversityDocument,
  type UniversityActionState,
} from "@/actions/universities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { FileUploader } from "@/components/shared/file-uploader";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: UniversityActionState = { ok: false };

export function UniversityDocuments({
  universityId,
  canManage,
  documents,
}: {
  universityId: string;
  canManage: boolean;
  documents: {
    id: string;
    fileKey: string;
    fileName: string;
    size: string;
    caption: string | null;
  }[];
}) {
  const [state, formAction] = useActionState(uploadUniversityDocument, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      if (state.message) toast.success(state.message);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Documents ({documents.length})</CardTitle>
          <p className="text-sm text-muted-foreground">
            Application forms, prospectuses and agreements. Visible to every member agency.
          </p>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <EmptyState
              title="No documents uploaded"
              description="Add the institution's application forms so members are working from the current version."
              compact
            />
          ) : (
            <ul className="space-y-2">
              {documents.map((file) => (
                <li key={file.id}>
                  <a
                    href={`/api/files/${file.fileKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-accent"
                  >
                    <Download
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{file.caption ?? file.fileName}</span>
                      {file.caption && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {file.fileName}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {file.size}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="size-4 text-muted-foreground" aria-hidden="true" />
              Upload a document
            </CardTitle>
          </CardHeader>
          <CardContent>
            {state.message && !state.ok && (
              <Alert variant="destructive" className="mb-4">
                {state.message}
              </Alert>
            )}

            <form ref={formRef} action={formAction} className="space-y-4">
              <input type="hidden" name="universityId" value={universityId} />

              <FileUploader
                name="document"
                label="Choose a document"
                description="PDF, image or Office file, max 10 MB."
                required
              />

              <Field
                label="Caption"
                htmlFor="caption"
                hint="What members should understand this file to be."
              >
                <Input
                  id="caption"
                  name="caption"
                  placeholder="2026 spring intake application form"
                />
              </Field>

              <SubmitButton pendingLabel="Uploading…">Upload</SubmitButton>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
