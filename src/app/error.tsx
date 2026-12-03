"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonClass, Button, Notice } from "@/components/kit";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] unhandled render error", error);
  }, [error]);

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-reading items-center px-4 py-12">
      <div className="w-full space-y-4">
        <Notice tone="danger" title="Something went wrong">
          We could not load this page right now. You can try again, or return to the homepage.
        </Notice>
        <div className="flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <Link href="/" className={buttonClass({ variant: "secondary" })}>
            Go to homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
