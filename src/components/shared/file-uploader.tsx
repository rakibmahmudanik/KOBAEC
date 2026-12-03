"use client";

import * as React from "react";
import { Upload, File as FileIcon, X, AlertCircle } from "lucide-react";

import { cn, formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const ACCEPTED = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx";
// Matches next.config.ts experimental.serverActions.bodySizeLimit ("4mb").
const MAX_SIZE = 4 * 1024 * 1024;

/**
 * Drag-and-drop file input. Validation here is a courtesy to the user — the
 * server re-validates size, MIME type and extension in `lib/storage.ts`
 * before anything is written, since client checks are trivially bypassed.
 */
export function FileUploader({
  name,
  label = "Upload file",
  description,
  multiple = false,
  required = false,
  accept = ACCEPTED,
  maxSize = MAX_SIZE,
  className,
}: {
  name: string;
  label?: string;
  description?: string;
  multiple?: boolean;
  required?: boolean;
  accept?: string;
  maxSize?: number;
  className?: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [files, setFiles] = React.useState<File[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function acceptFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list);

    const tooBig = incoming.find((f) => f.size > maxSize);
    if (tooBig) {
      setError(`"${tooBig.name}" exceeds ${formatBytes(maxSize)}`);
      return;
    }

    setError(null);
    setFiles(multiple ? [...files, ...incoming] : incoming.slice(0, 1));
  }

  function removeAt(index: number) {
    const next = files.filter((_, i) => i !== index);
    setFiles(next);

    // Keep the real input in sync — it is what actually submits.
    const dt = new DataTransfer();
    next.forEach((f) => dt.items.add(f));
    if (inputRef.current) inputRef.current.files = dt.files;
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          acceptFiles(e.dataTransfer.files);
          if (inputRef.current) inputRef.current.files = e.dataTransfer.files;
        }}
        className={cn(
          "rounded-xl border-2 border-dashed p-6 text-center transition-colors",
          dragging ? "border-primary bg-accent" : "border-border bg-card/50",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          id={name}
          name={name}
          accept={accept}
          multiple={multiple}
          required={required && files.length === 0}
          onChange={(e) => acceptFiles(e.target.files)}
          className="sr-only"
        />

        <Upload className="mx-auto mb-2 size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {description ?? `PDF, JPG, PNG or Office document · max ${formatBytes(maxSize)}`}
        </p>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => inputRef.current?.click()}
        >
          Choose {multiple ? "files" : "file"}
        </Button>
      </div>

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-destructive" role="alert">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {error}
        </p>
      )}

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((file, i) => (
            <li
              key={`${file.name}-${i}`}
              className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
            >
              <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatBytes(file.size)}
              </span>
              <button
                type="button"
                onClick={() => removeAt(i)}
                aria-label={`Remove ${file.name}`}
                className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-destructive"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
