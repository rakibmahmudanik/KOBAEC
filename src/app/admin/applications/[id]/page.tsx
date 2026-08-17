import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Building2, User, FileText, Download, History, PenLine } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ActivityTimeline, type TimelineItem } from "@/components/shared/activity-timeline";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { DecisionPanel } from "@/app/admin/applications/[id]/decision-panel";
import { PaymentPanel } from "@/app/admin/applications/[id]/payment-panel";
import { getSetting } from "@/lib/settings";
import {
  formatDate,
  formatDateTime,
  formatBytes,
  humanizeEnum,
  maskIdentifier,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Application review" };
export const dynamic = "force-dynamic";

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("applications.view");
  const { id } = await params;

  const application = await prisma.membershipApplication.findFirst({
    where: { id, deletedAt: null },
    include: {
      documents: { where: { deletedAt: null }, orderBy: { type: "asc" } },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: { reviewer: { select: { name: true } } },
      },
      agency: { select: { id: true, membershipId: true, slug: true } },
      paymentVerifiedBy: { select: { name: true } },
      rulesVersion: {
        select: { version: true, policy: { select: { title: true } } },
      },
    },
  });

  if (!application) notFound();

  const expectedFee = await getSetting<number>("membership.feeAmount", 0);
  const receipt = application.documents.find((doc) => doc.type === "PAYMENT_RECEIPT");

  const timeline: TimelineItem[] = application.reviews.map((review) => ({
    id: review.id,
    title: `Status changed to ${humanizeEnum(review.toStatus)}`,
    description: review.comment,
    actor: review.reviewer.name,
    timestamp: review.createdAt,
    tone:
      review.toStatus === "APPROVED"
        ? "success"
        : review.toStatus === "REJECTED"
          ? "danger"
          : "default",
  }));

  const isDecided = application.status === "APPROVED" || application.status === "REJECTED";

  return (
    <>
      <PageHeader
        title={application.agencyName}
        description={`Reference ${application.referenceNumber} · submitted ${formatDate(application.submittedAt)}`}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Applications", href: "/admin/applications" },
          { label: application.referenceNumber },
        ]}
        actions={<StatusBadge status={application.status} />}
      />

      {application.status === "APPROVED" && application.agency && (
        <Alert variant="success" className="mb-6" title="Application approved">
          Admitted as{" "}
          <span className="font-mono font-semibold">{application.agency.membershipId}</span>.{" "}
          <Link
            href={`/admin/members/${application.agency.id}`}
            className="font-medium underline underline-offset-2"
          >
            Open the member record
          </Link>
          .
        </Alert>
      )}

      {application.status === "REJECTED" && (
        <Alert variant="destructive" className="mb-6" title="Application rejected">
          {application.rejectionReason ?? "No reason recorded."}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Agency information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
                Agency information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail label="Trading name" value={application.agencyName} />
                <Detail label="Legal name" value={application.legalName} />
                <Detail
                  label="Year established"
                  value={application.yearEstablished?.toString()}
                />
                <Detail label="Trade licence" value={application.tradeLicenseNo} mono />
                <Detail label="TIN" value={application.tinNumber} mono />
                <Detail label="Company registration" value={application.companyRegNo} mono />
                <Detail label="City" value={application.city} />
                <Detail label="District" value={application.district} />
                <Detail
                  label="Office address"
                  value={application.officeAddress}
                  className="sm:col-span-2"
                />
                <Detail label="Official email" value={application.email} />
                <Detail label="Phone" value={application.phone} />
                <Detail label="Website" value={application.website} link />
                <Detail label="Facebook" value={application.facebookUrl} link />
                <Detail
                  label="Membership requested"
                  value={humanizeEnum(application.requestedType)}
                />
              </dl>
            </CardContent>
          </Card>

          {/* Owner information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="size-4 text-muted-foreground" aria-hidden="true" />
                Owner information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail label="Full name" value={application.ownerName} />
                <Detail label="Email" value={application.ownerEmail} />
                <Detail label="Phone" value={application.ownerPhone} />
                {/* Identity numbers are masked in the list view; the full
                    value lives in the uploaded document, access to which is
                    itself audited. */}
                <Detail label="NID" value={maskIdentifier(application.ownerNid)} mono />
                <Detail
                  label="Passport"
                  value={maskIdentifier(application.ownerPassport)}
                  mono
                />
              </dl>
            </CardContent>
          </Card>

          {/* Membership fee */}
          <PaymentPanel
            canReview={user.permissions.has("applications.review") && !isDecided}
            payment={{
              applicationId: application.id,
              status: application.paymentStatus,
              amount: application.paymentAmount?.toString() ?? null,
              currency: application.paymentCurrency,
              method: application.paymentMethod,
              transactionRef: application.paymentTransactionRef,
              paidOn: application.paymentDate,
              note: application.paymentNote,
              verifiedBy: application.paymentVerifiedBy?.name ?? null,
              verifiedAt: application.paymentVerifiedAt,
              expectedFee,
              receipt: receipt
                ? { fileKey: receipt.fileKey, fileName: receipt.fileName }
                : null,
            }}
          />

          {/* Signed rules acceptance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PenLine className="size-4 text-muted-foreground" aria-hidden="true" />
                Rules and regulations
              </CardTitle>
            </CardHeader>
            <CardContent>
              {application.signatureData ? (
                <>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Detail label="Signed by" value={application.signatoryName} />
                    <Detail label="Position" value={application.signatoryRole} />
                    <Detail
                      label="Signed at"
                      value={
                        application.signedAt
                          ? formatDateTime(application.signedAt)
                          : null
                      }
                    />
                    <Detail
                      label="Version accepted"
                      value={
                        application.rulesVersion
                          ? `${application.rulesVersion.policy.title} v${application.rulesVersion.version}`
                          : "Not recorded"
                      }
                    />
                    <Detail label="IP address" value={application.signatureIp} mono />
                  </dl>

                  <div className="mt-4">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Signature
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={application.signatureData}
                      alt={`Signature of ${application.signatoryName ?? "the applicant"}`}
                      className="mt-1.5 h-32 w-full max-w-md rounded-lg border border-border bg-white object-contain"
                    />
                  </div>
                </>
              ) : (
                <Alert variant="warning">
                  This application was submitted before signing was required, so no signed
                  acceptance of the rules is on file.
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Documents */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
                Submitted documents ({application.documents.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {application.documents.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No documents uploaded"
                  description="This application was submitted without supporting documents."
                  compact
                />
              ) : (
                <ul className="divide-y divide-border">
                  {application.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <FileText
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{humanizeEnum(doc.type)}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {doc.fileName} · {formatBytes(doc.fileSize)}
                        </p>
                      </div>
                      <StatusBadge status={doc.status} />
                      <Button asChild variant="outline" size="sm">
                        <a href={`/api/files/${doc.fileKey}`} target="_blank" rel="noreferrer">
                          <Download className="size-3.5" />
                          View
                        </a>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Decision + history */}
        <div className="space-y-6">
          {!isDecided && (
            <DecisionPanel
              applicationId={application.id}
              currentStatus={application.status}
              canApprove={user.permissions.has("applications.approve")}
              canReject={user.permissions.has("applications.reject")}
              paymentStatus={application.paymentStatus}
            />
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-muted-foreground" aria-hidden="true" />
                Review history
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline
                items={timeline}
                emptyTitle="No review actions recorded yet"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Detail({
  label,
  value,
  mono,
  link,
  className,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  link?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm ${mono ? "font-mono" : ""}`}>
        {!value ? (
          <span className="text-muted-foreground">—</span>
        ) : link ? (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all text-primary hover:underline"
          >
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
