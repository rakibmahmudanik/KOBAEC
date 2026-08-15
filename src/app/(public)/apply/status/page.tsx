import type { Metadata } from "next";
import Link from "next/link";
import { Search, FileText } from "lucide-react";

import { lookupApplicationStatus } from "@/actions/applications";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { SectionHeading } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ActivityTimeline, type TimelineItem } from "@/components/shared/activity-timeline";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Application status",
  description: "Check the status of a KOBAEC membership application.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Plain-English explanation of each state, shown to the applicant. */
const STATUS_GUIDANCE: Record<string, string> = {
  SUBMITTED:
    "Your application has been received and is queued for review by the secretariat.",
  UNDER_REVIEW:
    "The secretariat is verifying your documents and business standing. No action is needed from you right now.",
  DOCUMENTS_REQUIRED:
    "Additional documents are needed. Check the note below and email them to the secretariat quoting your reference number.",
  INTERVIEW_REQUIRED:
    "An interview has been requested. The secretariat will contact you to arrange a time.",
  EXECUTIVE_REVIEW:
    "Your application has been referred to the executive committee for a decision.",
  APPROVED:
    "Your application was approved. Check your email for your membership ID and portal access.",
  REJECTED: "Your application was not approved. The reason is shown below.",
  WITHDRAWN: "This application was withdrawn.",
};

export default async function ApplicationStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; email?: string }>;
}) {
  const { ref, email } = await searchParams;

  const application =
    ref && email ? await lookupApplicationStatus(ref, email) : null;
  const searched = Boolean(ref && email);

  const timeline: TimelineItem[] =
    application?.reviews.map((review) => ({
      id: review.id,
      title: `Moved to ${humanizeEnum(review.toStatus)}`,
      description: review.comment,
      timestamp: review.createdAt,
      tone:
        review.toStatus === "APPROVED"
          ? "success"
          : review.toStatus === "REJECTED"
            ? "danger"
            : "default",
    })) ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:py-20">
      <SectionHeading
        eyebrow="Membership application"
        title="Check your application status"
        description="Enter the reference number from your confirmation email together with the official email address used on the application."
      />

      <Card>
        <CardContent className="p-6">
          <form method="get" className="grid gap-4 sm:grid-cols-2">
            <Field label="Reference number" htmlFor="ref" required>
              <Input
                id="ref"
                name="ref"
                defaultValue={ref ?? ""}
                placeholder="APP-2026-0001"
                required
                className="font-mono uppercase"
              />
            </Field>

            <Field label="Official email address" htmlFor="email" required>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={email ?? ""}
                placeholder="info@agency.com"
                required
              />
            </Field>

            <div className="sm:col-span-2">
              <Button type="submit">
                <Search className="size-4" />
                Check status
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {searched && !application && (
        <Alert variant="warning" className="mt-6" title="No matching application">
          No application matches that reference number and email address. Check both for
          typing errors — the email must be the one used on the application.
        </Alert>
      )}

      {application && (
        <>
          <Card className="mt-6">
            <CardContent className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm text-muted-foreground">
                    {application.referenceNumber}
                  </p>
                  <h2 className="mt-0.5 text-xl font-semibold">{application.agencyName}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Submitted {formatDate(application.submittedAt)}
                  </p>
                </div>
                <StatusBadge status={application.status} />
              </div>

              <Alert
                variant={
                  application.status === "APPROVED"
                    ? "success"
                    : application.status === "REJECTED"
                      ? "destructive"
                      : "info"
                }
                className="mt-5"
              >
                {STATUS_GUIDANCE[application.status] ?? "Your application is in progress."}
              </Alert>

              {application.status === "APPROVED" && application.agency && (
                <div className="mt-4 rounded-lg border border-border bg-muted/50 p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Membership ID
                  </p>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {application.agency.membershipId}
                  </p>
                  <Button asChild size="sm" className="mt-3">
                    <Link href="/login">Sign in to the member portal</Link>
                  </Button>
                </div>
              )}

              {application.rejectionReason && (
                <div className="mt-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Reason
                  </p>
                  <p className="mt-1 text-sm">{application.rejectionReason}</p>
                </div>
              )}

              {application.decisionNote &&
                application.status !== "REJECTED" &&
                application.status !== "APPROVED" && (
                  <div className="mt-4">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Note from the review team
                    </p>
                    <p className="mt-1 text-sm">{application.decisionNote}</p>
                  </div>
                )}

              {application.interviewScheduledAt && (
                <div className="mt-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Interview scheduled
                  </p>
                  <p className="mt-1 text-sm">
                    {formatDate(application.interviewScheduledAt)}
                  </p>
                </div>
              )}

              {application.status !== "APPROVED" &&
                application.paymentStatus !== "NOT_SUBMITTED" && (
                  <div className="mt-4 rounded-lg border border-border p-4">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Membership fee
                    </p>
                    <p className="mt-1 text-sm">
                      {application.paymentStatus === "VERIFIED"
                        ? "Your payment has been verified. No further action is needed on the fee."
                        : application.paymentStatus === "REJECTED"
                          ? "We could not verify your payment. Contact the secretariat with a correct receipt, quoting your reference number."
                          : "Your receipt is with the secretariat for verification. Your application cannot be approved until this is confirmed."}
                    </p>
                    {application.paymentTransactionRef && (
                      <p className="mt-1.5 font-mono text-xs text-muted-foreground">
                        Reference {application.paymentTransactionRef}
                      </p>
                    )}
                    {application.paymentStatus === "REJECTED" && application.paymentNote && (
                      <p className="mt-2 text-sm">
                        <span className="text-muted-foreground">Reason: </span>
                        {application.paymentNote}
                      </p>
                    )}
                  </div>
                )}
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardContent className="p-6">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                <FileText className="size-4" aria-hidden="true" />
                Documents submitted ({application.documents.length})
              </h3>

              {application.documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents on file.</p>
              ) : (
                <ul className="space-y-2">
                  {application.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-4 py-2.5 text-sm"
                    >
                      <span className="min-w-0 flex-1">{humanizeEnum(doc.type)}</span>
                      <StatusBadge status={doc.status} />
                      {doc.reviewNote && (
                        <span className="w-full text-xs text-muted-foreground">
                          {doc.reviewNote}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {timeline.length > 0 && (
            <Card className="mt-6">
              <CardContent className="p-6">
                <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Progress
                </h3>
                <ActivityTimeline items={timeline} />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
