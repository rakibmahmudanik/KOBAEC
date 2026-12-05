"use client";
import { useId, useState } from "react";
import { cn } from "./cn";
import { UploadIcon } from "./icons";

/** Keeps a native file input, so existing Server Actions receive the same field name. */
export function FileUpload({ label, name, hint, required, multiple, accept = ".pdf,.jpg,.jpeg,.png", maxMb, error, onFilesChange }: {
  label: string; name: string; hint?: string; required?: boolean; multiple?: boolean; accept?: string; maxMb: number; error?: string;
  onFilesChange?: (files: File[]) => void;
}) {
  const id = useId();
  const [files, setFiles] = useState<string[]>([]);
  const [tooBig, setTooBig] = useState<string>();
  const message = error ?? tooBig;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}{!required && <span className="font-normal text-muted-foreground"> (optional)</span>}</span>
      <label htmlFor={id} className={cn("flex min-h-24 cursor-pointer items-center gap-3 rounded-ds-control border border-dashed border-ds-line-strong p-4 text-sm transition-colors duration-150 hover:bg-accent focus-within:outline-2 focus-within:outline-ring", message && "border-destructive")}>
        <UploadIcon className="shrink-0" />
        <span className="min-w-0"><span className="block truncate font-medium">{files.length ? files.join(", ") : multiple ? "Choose files" : "Choose file"}</span>
          <span className="text-muted-foreground">{hint ?? `PDF, JPG or PNG, up to ${maxMb} MB`}</span></span>
        <input id={id} type="file" name={name} required={required} multiple={multiple} accept={accept} className="sr-only" aria-label={label}
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            const big = list.find((f) => f.size > maxMb * 1024 * 1024);
            setTooBig(big ? `${big.name} exceeds the ${maxMb} MB single-file limit.` : undefined);
            e.target.setCustomValidity(big ? `File must be ${maxMb} MB or smaller.` : "");
            setFiles(list.map((f) => f.name));
            onFilesChange?.(list);
          }} />
      </label>
      {message && <p role="alert" className="text-sm text-ds-danger-ink">{message}</p>}
    </div>
  );
}
