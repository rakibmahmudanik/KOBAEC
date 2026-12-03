import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Card } from "@/components/kit";
import { KobaecWordmark } from "@/components/layout/brand";

/**
 * Auth layout: single centered column (max-w-form) without promotional sidebar cards.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface-muted px-4 py-8 sm:px-6">
      <header className="mx-auto flex w-full max-w-form items-center justify-between pb-6">
        <Link href="/" className="inline-flex items-center">
          <KobaecWordmark />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Website
        </Link>
      </header>

      <main
        id="main"
        className="mx-auto flex w-full max-w-form flex-1 flex-col justify-center py-4"
      >
        <Card className="p-6 sm:p-8">{children}</Card>

        <p className="mt-6 text-center text-caption text-ink-muted">
          Korea Bangladesh Education Council (KOBAEC) ·{" "}
          <Link href="/verify" className="underline underline-offset-2 hover:text-ink">
            Verify an agency
          </Link>{" "}
          ·{" "}
          <Link
            href="/apply/status"
            className="underline underline-offset-2 hover:text-ink"
          >
            Application status
          </Link>
        </p>
      </main>
    </div>
  );
}
