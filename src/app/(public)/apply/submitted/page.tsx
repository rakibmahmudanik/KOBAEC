import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Mail, Clock, AlertTriangle } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";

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

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:py-24">
      <Card>
        <CardContent className="p-8 text-center">
          <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </span>

          <h1 className="text-2xl font-semibold tracking-tight">Application submitted</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your membership application has been received by the KOBAEC secretariat.
          </p>

          {ref && (
            <div className="mx-auto mt-6 max-w-xs rounded-lg border border-border bg-muted/50 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Reference number
              </p>
              <p className="mt-1 font-mono text-lg font-semibold">{ref}</p>
            </div>
          )}

          {partial && (
            <Alert variant="warning" className="mt-6 text-left" title="Some documents did not upload">
              Your application was saved, but one or more files failed to upload. The
              review team will contact you to collect them — no need to reapply.
            </Alert>
          )}

          <div className="mt-8 space-y-4 text-left">
            <NextStep
              icon={Mail}
              title="Check your email"
              body="A confirmation containing your reference number has been sent to the official email address on the application."
            />
            <NextStep
              icon={Clock}
              title="Review takes 2–4 weeks"
              body="The secretariat verifies your documents and business standing. You may be asked for clarification, additional documents, or an interview with the executive committee."
            />
            <NextStep
              icon={AlertTriangle}
              title="Keep your reference number"
              body="You need it, along with your email address, to check the application status at any time."
            />
          </div>

          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild variant="outline">
              <Link href="/apply/status">Check application status</Link>
            </Button>
            <Button asChild>
              <Link href="/">Return to homepage</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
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
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}
