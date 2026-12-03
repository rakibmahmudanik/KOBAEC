"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/kit";

/** Copies an application reference number to the clipboard with polite feedback. */
export function CopyReferenceButton({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts; user can still select text.
    }
  }

  return (
    <div className="flex items-center justify-center gap-2">
      <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
        {copied ? (
          <>
            <Check className="size-3.5" aria-hidden="true" />
            Copied
          </>
        ) : (
          <>
            <Copy className="size-3.5" aria-hidden="true" />
            Copy reference
          </>
        )}
      </Button>
      <span className="sr-only" aria-live="polite">
        {copied ? `Reference number ${reference} copied.` : ""}
      </span>
    </div>
  );
}
