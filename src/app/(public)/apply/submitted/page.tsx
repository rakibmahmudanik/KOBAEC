import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Mail, Clock, AlertTriangle } from "lucide-react";

import {
  Card,
  Container,
  Notice,
  buttonClass,
} from "@/components/kit";
import { CopyReferenceButton } from "@/app/(public)/apply/submitted/copy-reference-button";

export const metadata: Metadata = {
  title: "Application submitted",
  robots: { index: false, follow: false },
};

export default async function ApplicationSubmittedPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; partial?: string }>;
}) {
  const { ref, partial } = await searchParams;

  const statusHref = ref
    ? `/apply/status?ref=${encodeURIComponent(ref)}`
    : "/apply/status";

  return (
    <Container className="py-12 lg:py-20">
      <div className="mx-auto max-w-2xl">
        <Card className="p-6 text-center sm:p-8">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-success-soft text-success-ink">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </span>

          <h1 className="text-h1 text-ink">Application submitted</h1>
          <p className="mt-2 text-small text-ink-muted">
            Your membership application has been received by the KOBAEC secretariat.
          </p>

          {ref && (
            <div className="mx-auto mt-6 max-w-sm rounded-md border border-border bg-surface-muted p-4">
              <p className="text-caption uppercase tracking-wide text-ink-muted">
                Reference number
              </p>
              <p className="mt-1 select-all font-mono text-h3 font-semibold text-ink">
                {ref}
              </p>
              <div className="mt-3">
                <CopyReferenceButton reference={ref} />
              </div>
            </div>
          )}

          {partial && (
            <div className="mt-6 text-left">
              <Notice tone="warning" title="Some documents did not upload">
                Your application was saved, but one or more files failed to upload. The
                review team will contact you to collect them — no need to reapply.
              </Notice>
            </div>
          )}

          <div className="mt-8 space-y-4 border-t border-border pt-6 text-left">
            <NextStep
              icon={Mail}
              title="Check your email"
              body="A confirmation containing your reference number has been sent to the official email address on the application."
            />
            <NextStep
              icon={Clock}
              title="Review takes 2 to 4 weeks"
              body="The secretariat verifies your documents and business standing. You may be asked for clarification, additional documents, or an interview."
            />
            <NextStep
              icon={AlertTriangle}
              title="Keep your reference number"
              body="You need it, along with your official email address, to check application status at any time."
            />
          </div>

          <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href={statusHref}
              className={buttonClass({ variant: "secondary" })}
            >
              Check application status
            </Link>
            <Link href="/" className={buttonClass({ variant: "primary" })}>
              Return to homepage
            </Link>
          </div>
        </Card>
      </div>
    </Container>
  );
}

function NextStep({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ElementType;
  title: string;
  body: string;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
      <div>
        <p className="text-small font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-small text-ink-muted">{body}</p>
      </div>
    </div>
  );
}
