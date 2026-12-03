import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Search } from "lucide-react";

import { lookupApplicationStatus } from "@/actions/applications";
import {
  Button,
  Card,
  Container,
  Field,
  Notice,
  PageHeader,
  StatusBadge,
  Timeline,
  buttonClass,
  formatDate,
  formatDateTime,
} from "@/components/kit";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Application status",
  description: "Check the status of a KOBAEC membership application.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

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

  const timelineItems =
    application?.reviews.map((review, index) => ({
      title: `Moved to ${humanizeEnum(review.toStatus)}`,
      date: formatDateTime(review.createdAt),
      note: review.comment ?? undefined,
      state:
        index === 0 &&
        application.status !== "APPROVED" &&
        application.status !== "REJECTED"
          ? ("current" as const)
          : ("done" as const),
    })) ?? [];

  return (
    <Container className="py-10 lg:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title="Check application status"
          description="Enter the reference number from your confirmation email together with the official email address used on the application."
        />

        <Card>
          <form method="get" className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Reference number"
              id="ref"
              name="ref"
              defaultValue={ref ?? ""}
              placeholder="APP-2026-0001"
              required
              className="font-mono uppercase"
            />

            <Field
              label="Official email address"
              id="email"
              name="email"
              type="email"
              defaultValue={email ?? ""}
              placeholder="info@agency.com"
              required
            />

            <div className="sm:col-span-2">
              <Button type="submit">
                <Search className="size-4" aria-hidden="true" />
                Check status
              </Button>
            </div>
          </form>
        </Card>

        {searched && !application && (
          <Notice tone="warning" title="No matching application">
            No application matches that reference number and email address. Check both
            for typing errors — the email must match the one on the application.
          </Notice>
        )}

        {application && (
          <>
            <Card className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-small text-ink-muted">
                    {application.referenceNumber}
                  </p>
                  <h2 className="mt-0.5 text-h2 text-ink">{application.agencyName}</h2>
                  <p className="mt-1 text-small text-ink-muted">
                    Submitted{" "}
                    {application.submittedAt
                      ? formatDate(application.submittedAt)
                      : "—"}
                  </p>
                </div>
                <StatusBadge status={application.status} />
              </div>

              <Notice
                tone={
                  application.status === "APPROVED"
                    ? "success"
                    : application.status === "REJECTED"
                      ? "danger"
                      : "info"
                }
                title="Current stage"
              >
                {STATUS_GUIDANCE[application.status] ?? "Your application is in progress."}
              </Notice>

              {application.status === "APPROVED" && application.agency && (
                <div className="rounded-md border border-border bg-surface-muted p-4">
                  <p className="text-caption uppercase tracking-wide text-ink-muted">
                    Membership ID
                  </p>
                  <p className="mt-1 font-mono text-h3 font-semibold text-ink">
                    {application.agency.membershipId}
                  </p>
                  <div className="mt-3">
                    <Link
                      href="/login"
                      className={buttonClass({ variant: "primary", size: "sm" })}
                    >
                      Sign in to the member portal
                    </Link>
                  </div>
                </div>
              )}

              {application.rejectionReason && (
                <div>
                  <p className="text-caption uppercase tracking-wide text-ink-muted">
                    Reason
                  </p>
                  <p className="mt-1 text-small text-ink">
                    {application.rejectionReason}
                  </p>
                </div>
              )}

              {application.decisionNote &&
                application.status !== "REJECTED" &&
                application.status !== "APPROVED" && (
                  <div>
                    <p className="text-caption uppercase tracking-wide text-ink-muted">
                      Note from the review team
                    </p>
                    <p className="mt-1 text-small text-ink">
                      {application.decisionNote}
                    </p>
                  </div>
                )}

              {application.interviewScheduledAt && (
                <div>
                  <p className="text-caption uppercase tracking-wide text-ink-muted">
                    Interview scheduled
                  </p>
                  <p className="mt-1 text-small text-ink">
                    {formatDate(application.interviewScheduledAt)}
                  </p>
                </div>
              )}

              {application.status !== "APPROVED" &&
                application.paymentStatus !== "NOT_SUBMITTED" && (
                  <div className="rounded-md border border-border p-4">
                    <p className="text-caption uppercase tracking-wide text-ink-muted">
                      Membership fee
                    </p>
                    <p className="mt-1 text-small text-ink">
                      {application.paymentStatus === "VERIFIED"
                        ? "Your payment has been verified. No further action is needed on the fee."
                        : application.paymentStatus === "REJECTED"
                          ? "We could not verify your payment. Contact the secretariat with a correct receipt, quoting your reference number."
                          : "Your receipt is with the secretariat for verification. Your application cannot be approved until this is confirmed."}
                    </p>
                    {application.paymentTransactionRef && (
                      <p className="mt-1.5 font-mono text-caption text-ink-muted">
                        Reference {application.paymentTransactionRef}
                      </p>
                    )}
                    {application.paymentStatus === "REJECTED" && application.paymentNote && (
                      <p className="mt-2 text-small text-ink">
                        <span className="text-ink-muted">Reason: </span>
                        {application.paymentNote}
                      </p>
                    )}
                  </div>
                )}
            </Card>

            <Card>
              <h3 className="mb-4 flex items-center gap-2 text-caption font-semibold uppercase tracking-wide text-ink-muted">
                <FileText className="size-4" aria-hidden="true" />
                Documents submitted ({application.documents.length})
              </h3>

              {application.documents.length === 0 ? (
                <p className="text-small text-ink-muted">No documents on file.</p>
              ) : (
                <ul className="divide-y divide-border rounded-md border border-border">
                  {application.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-small"
                    >
                      <span className="min-w-0 flex-1 text-ink">
                        {humanizeEnum(doc.type)}
                      </span>
                      <StatusBadge status={doc.status} />
                      {doc.reviewNote && (
                        <span className="w-full text-caption text-ink-muted">
                          {doc.reviewNote}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {timelineItems.length > 0 && (
              <Card>
                <h3 className="mb-4 text-caption font-semibold uppercase tracking-wide text-ink-muted">
                  Progress
                </h3>
                <Timeline items={timelineItems} />
              </Card>
            )}
          </>
        )}
      </div>
    </Container>
  );
}
