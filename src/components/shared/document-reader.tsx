"use client";

import * as React from "react";
import { ExternalLink, Maximize2, Minimize2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Reads a PDF in place rather than downloading it.
 *
 * `<object>` hands the file to the browser's built-in viewer, which renders
 * the embedded Bangla fonts correctly — the reason the document is shown as a
 * PDF at all rather than transcribed into HTML.
 *
 * Mobile browsers are the catch: several refuse to render a PDF inline and
 * leave an empty box. `<object>` falls back to its children when it cannot
 * display the resource, so the fallback is a real link rather than a blank
 * frame. There is no reliable way to feature-detect this, which is why the
 * fallback is markup the browser chooses, not a script guess.
 */
export function DocumentReader({
  src,
  title,
  className,
  initialHeight = 520,
}: {
  src: string;
  title: string;
  className?: string;
  initialHeight?: number;
}) {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div className={cn("overflow-hidden rounded-lg border border-border", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        <span className="flex gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <>
                <Minimize2 className="size-3.5" />
                Shorter
              </>
            ) : (
              <>
                <Maximize2 className="size-3.5" />
                Taller
              </>
            )}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={src} target="_blank" rel="noreferrer">
              <ExternalLink className="size-3.5" />
              Open full screen
            </a>
          </Button>
        </span>
      </div>

      <object
        data={src}
        type="application/pdf"
        className="block w-full bg-white"
        style={{ height: expanded ? 900 : initialHeight }}
        aria-label={title}
      >
        <div className="p-6 text-center">
          <p className="text-sm">
            Your browser cannot show the document inline.
          </p>
          <Button asChild className="mt-3" variant="outline" size="sm">
            <a href={src} target="_blank" rel="noreferrer">
              <ExternalLink className="size-3.5" />
              Open the document
            </a>
          </Button>
        </div>
      </object>
    </div>
  );
}
