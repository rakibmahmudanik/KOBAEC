import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, FileText, ScrollText, Wallet, AlertTriangle } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import {
  evaluateStanding,
  STANDING_CHECKS,
  REQUIRED_DOCUMENT_TYPES,
} from "@/lib/good-standing";
import { getPendingPolicyVersions, getCurrentMembership } from "@/lib/queries/portal";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { AppealDialog } from "@/app/portal/compliance/appeal-dialog";
import {
  formatDate,
  humanizeEnum,
  formatCurrency,
  daysUntil,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Compliance" };
export const dynamic = "force-dynamic";

export default async function CompliancePage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;
  const canSubmitAppeal = user.permissions.has("appeals.submit");

  const [standing, membership, pendingPolicies, documents, disciplinary] =
    await Promise.all([
      evaluateStanding(agencyId),
      getCurrentMembership(agencyId),
      getPendingPolicyVersions(agencyId),
      prisma.agencyDocument.findMany({
        where: { agencyId, deletedAt: null },
        orderBy: { type: "asc" },
        select: {
          id: true,
          type: true,
          status: true,
          expiryDate: true,
          fileName: true,
          reviewNote: true,
        },
      }),
      prisma.disciplinaryAction.findMany({
        where: { agencyId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          referenceNumber: true,
          type: true,
          status: true,
          violation: true,
          decision: true,
          description: true,
          effectiveFrom: true,
          effectiveUntil: true,
          appealDeadline: true,
          appeals: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              referenceNumber: true,
              status: true,
              decision: true,
              hearingScheduledAt: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

  const goodStanding = standing.standing === "GOOD_STANDING";
  const documentsByType = new Map(documents.map((d) => [d.type, d]));

  return (
    <>
      <PageHeader
        title="Compliance status"
        description="Every condition KOBAEC checks to determine your agency's good standing, and exactly what is outstanding."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Compliance" }]}
      />

      {/* Headline verdict */}
      <Card
        className={
          goodStanding
            ? "mb-6 border-emerald-200 dark:border-emerald-900"
            : "mb-6 border-amber-200 dark:border-amber-900"
        }
      >
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <span
            className={
              goodStanding
                ? "flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                : "flex size-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
            }
          >
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={standing.standing} />
              {standing.overridden && (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  Status set manually by KOBAEC
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {standing.passed.length} of {standing.passed.length + standing.failed.length}{" "}
              compliance checks passing
              {standing.failed.length > 0 &&
                ` — ${standing.failed.length} ${standing.failed.length === 1 ? "item needs" : "items need"} attention.`}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Check-by-check */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Compliance checks</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {(Object.keys(standing.detail) as (keyof typeof STANDING_CHECKS)[]).map((key) => (
              <li
                key={key}
                className="flex flex-wrap items-start gap-3 rounded-lg border border-border p-3"
              >
                <BooleanBadge
                  value={standing.detail[key].passed}
                  trueLabel="Pass"
                  falseLabel="Action needed"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{STANDING_CHECKS[key]}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {standing.detail[key].note}
                  </p>
                </div>
                {!standing.detail[key].passed && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={remedyLink(key)}>Resolve</Link>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Documents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
              Required documents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {REQUIRED_DOCUMENT_TYPES.map((type) => {
                const doc = documentsByType.get(type);
                return (
                  <li
                    key={type}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{humanizeEnum(type)}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {doc
                          ? `${doc.fileName}${doc.expiryDate ? ` · expires ${formatDate(doc.expiryDate)}` : ""}`
                          : "Not uploaded"}
                      </p>
                      {doc?.reviewNote && (
                        <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                          {doc.reviewNote}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={doc?.status ?? "PENDING_REVIEW"} />
                  </li>
                );
              })}
            </ul>

            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/portal/agency">Manage documents</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Membership + fee */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
              Membership and fee
            </CardTitle>
          </CardHeader>
          <CardContent>
            {membership ? (
              <dl className="space-y-3 text-sm">
                <Row label="Membership type" value={humanizeEnum(membership.type)} />
                <Row
                  label="Term"
                  value={`${formatDate(membership.startDate)} — ${formatDate(membership.expiryDate)}`}
                />
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <StatusBadge status={membership.status} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Fee</dt>
                  <dd className="flex items-center gap-2">
                    <span>
                      {formatCurrency(
                        membership.feeAmount?.toString() ?? null,
                        membership.currency,
                      )}
                    </span>
                    <BooleanBadge
                      value={membership.feePaid}
                      trueLabel="Paid"
                      falseLabel="Outstanding"
                    />
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState title="No membership term on record" compact />
            )}

            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/portal/membership">Membership details</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Outstanding policies */}
      {pendingPolicies.length > 0 && (
        <Card className="mt-6 border-amber-200 dark:border-amber-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScrollText className="size-4 text-muted-foreground" aria-hidden="true" />
              Policies awaiting acknowledgement ({pendingPolicies.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {pendingPolicies.map((version) => (
                <li key={version.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium">{version.policy.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Version {version.version}
                    {version.acknowledgementDeadline &&
                      ` · deadline ${formatDate(version.acknowledgementDeadline)}`}
                  </p>
                </li>
              ))}
            </ul>
            <Button asChild size="sm" className="mt-4">
              <Link href="/portal/policies">Review and accept</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Disciplinary record and appeals */}
      {disciplinary.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-muted-foreground" aria-hidden="true" />
              Disciplinary record
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="info" className="mb-4">
              Disciplinary records are permanent and are retained after the originating
              complaint is closed. An overturned sanction is marked overturned rather than
              removed.
            </Alert>

            <ul className="space-y-4">
              {disciplinary.map((action) => {
                const appealDays = action.appealDeadline
                  ? daysUntil(action.appealDeadline)
                  : null;
                const openAppeal = action.appeals.find(
                  (a) => !["REJECTED", "CLOSED"].includes(a.status),
                );
                const canAppeal =
                  canSubmitAppeal &&
                  !openAppeal &&
                  action.status === "ACTIVE" &&
                  appealDays !== null &&
                  appealDays >= 0;

                return (
                  <li key={action.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={action.type} />
                      <StatusBadge status={action.status} showIcon={false} />
                      <span className="font-mono text-xs text-muted-foreground">
                        {action.referenceNumber}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {formatDate(action.effectiveFrom)}
                        {action.effectiveUntil && ` — ${formatDate(action.effectiveUntil)}`}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium">{action.violation}</p>

                    <div className="mt-2 rounded-lg border border-border bg-muted/40 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Decision
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm">{action.decision}</p>
                    </div>

                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-medium text-primary">
                        Read the full findings
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                        {action.description}
                      </p>
                    </details>

                    {openAppeal && (
                      <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900 dark:bg-blue-950/30">
                        <p className="flex flex-wrap items-center gap-2 text-xs">
                          <StatusBadge status={openAppeal.status} showIcon={false} />
                          <span className="font-mono text-muted-foreground">
                            {openAppeal.referenceNumber}
                          </span>
                          <span className="text-muted-foreground">
                            lodged {formatDate(openAppeal.createdAt)}
                          </span>
                        </p>
                        {openAppeal.hearingScheduledAt && (
                          <p className="mt-1.5 text-sm">
                            Hearing scheduled for {formatDate(openAppeal.hearingScheduledAt)}.
                          </p>
                        )}
                        {openAppeal.decision && (
                          <p className="mt-1.5 whitespace-pre-wrap text-sm">
                            {openAppeal.decision}
                          </p>
                        )}
                      </div>
                    )}

                    {appealDays !== null && (
                      <p
                        className={
                          appealDays >= 0
                            ? "mt-2 text-xs text-amber-600 dark:text-amber-400"
                            : "mt-2 text-xs text-muted-foreground"
                        }
                      >
                        {appealDays >= 0
                          ? `Appeal deadline ${formatDate(action.appealDeadline!)} — ${appealDays} days remaining`
                          : `Appeal window closed on ${formatDate(action.appealDeadline!)}`}
                      </p>
                    )}

                    {canAppeal && (
                      <div className="mt-3">
                        <AppealDialog
                          actionId={action.id}
                          actionType={action.type}
                          violation={action.violation}
                          deadlineLabel={formatDate(action.appealDeadline!)}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function remedyLink(check: string): string {
  switch (check) {
    case "POLICIES_ACCEPTED":
      return "/portal/policies";
    case "DOCUMENTS_VALID":
      return "/portal/agency";
    case "FEE_PAID":
    case "MEMBERSHIP_ACTIVE":
      return "/portal/membership";
    default:
      return "/portal/messages";
  }
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
