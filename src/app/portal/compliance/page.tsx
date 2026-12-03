import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, FileText, ScrollText, Wallet } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import {
  REQUIRED_DOCUMENT_TYPES,
  STANDING_CHECKS,
  evaluateStanding,
} from "@/lib/good-standing";
import { getCurrentMembership, getPendingPolicyVersions } from "@/lib/queries/portal";
import {
  Card,
  EmptyState,
  Facts,
  Notice,
  PageHeader,
  StandingChecklist,
  StatusBadge,
  buttonClass,
  formatDate,
} from "@/components/kit";
import { AppealDialog } from "@/app/portal/compliance/appeal-dialog";
import { daysUntil, formatCurrency, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Compliance" };
export const dynamic = "force-dynamic";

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

  const standingChecks = (
    Object.keys(standing.detail) as (keyof typeof STANDING_CHECKS)[]
  ).map((key) => ({
    label: STANDING_CHECKS[key],
    passed: standing.detail[key].passed,
    reason: standing.detail[key].note,
    fix: !standing.detail[key].passed ? (
      <Link
        href={remedyLink(key)}
        className={buttonClass({ variant: "secondary", size: "sm" })}
      >
        Resolve
      </Link>
    ) : undefined,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance status"
        description="Every condition KOBAEC checks to determine your agency's good standing, and what is currently outstanding."
      />

      <Notice
        tone={goodStanding ? "success" : "warning"}
        title={
          goodStanding
            ? "In good standing"
            : `${humanizeEnum(standing.standing)} — attention needed`
        }
      >
        <p>
          {standing.passed.length} of{" "}
          {standing.passed.length + standing.failed.length} compliance checks passing.
          {standing.overridden && " Status set manually by KOBAEC."}
        </p>
      </Notice>

      <StandingChecklist checks={standingChecks} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-h3 text-ink">
            <FileText className="size-4 text-ink-muted" aria-hidden="true" />
            Required documents
          </h2>

          <ul className="divide-y divide-border rounded-md border border-border">
            {REQUIRED_DOCUMENT_TYPES.map((type) => {
              const doc = documentsByType.get(type);
              return (
                <li
                  key={type}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 text-small"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{humanizeEnum(type)}</p>
                    <p className="mt-0.5 text-caption text-ink-muted">
                      {doc
                        ? `${doc.fileName}${doc.expiryDate ? ` · expires ${formatDate(doc.expiryDate)}` : ""}`
                        : "Not uploaded"}
                    </p>
                    {doc?.reviewNote && (
                      <p className="mt-1 text-caption text-warning-ink">
                        {doc.reviewNote}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={doc?.status ?? "PENDING_REVIEW"} />
                </li>
              );
            })}
          </ul>

          <div>
            <Link
              href="/portal/agency"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              Manage agency documents
            </Link>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-h3 text-ink">
            <Wallet className="size-4 text-ink-muted" aria-hidden="true" />
            Membership and fee
          </h2>

          {membership ? (
            <Facts
              items={[
                { label: "Membership type", value: humanizeEnum(membership.type) },
                {
                  label: "Current term",
                  value: `${formatDate(membership.startDate)} to ${formatDate(membership.expiryDate)}`,
                },
                { label: "Status", value: <StatusBadge status={membership.status} /> },
                {
                  label: "Annual fee",
                  value: `${formatCurrency(membership.feeAmount?.toString() ?? null, membership.currency)} (${membership.feePaid ? "Paid" : "Outstanding"})`,
                },
              ]}
            />
          ) : (
            <EmptyState title="No membership term on record" />
          )}

          <div>
            <Link
              href="/portal/membership"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              Membership details
            </Link>
          </div>
        </Card>
      </div>

      {pendingPolicies.length > 0 && (
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-h3 text-ink">
            <ScrollText className="size-4 text-ink-muted" aria-hidden="true" />
            Policies awaiting acknowledgement ({pendingPolicies.length})
          </h2>

          <ul className="divide-y divide-border rounded-md border border-border">
            {pendingPolicies.map((version) => (
              <li key={version.id} className="px-4 py-3 text-small">
                <p className="font-medium text-ink">{version.policy.title}</p>
                <p className="text-caption text-ink-muted">
                  Version {version.version}
                  {version.acknowledgementDeadline &&
                    ` · deadline ${formatDate(version.acknowledgementDeadline)}`}
                </p>
              </li>
            ))}
          </ul>

          <div>
            <Link
              href="/portal/policies"
              className={buttonClass({ variant: "primary", size: "sm" })}
            >
              Review and accept policies
            </Link>
          </div>
        </Card>
      )}

      {disciplinary.length > 0 && (
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-h3 text-ink">
            <AlertTriangle className="size-4 text-ink-muted" aria-hidden="true" />
            Disciplinary record
          </h2>

          <Notice tone="info" title="Permanent disciplinary record">
            Disciplinary records are retained after the originating complaint is closed.
            Overturned sanctions are marked overturned rather than deleted. Lodging an
            appeal does not suspend the sanction while under review.
          </Notice>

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
                <li
                  key={action.id}
                  className="space-y-3 rounded-md border border-border p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={action.type} />
                    <StatusBadge status={action.status} />
                    <span className="font-mono text-caption text-ink-muted">
                      {action.referenceNumber}
                    </span>
                    <span className="ml-auto text-caption text-ink-muted">
                      {formatDate(action.effectiveFrom)}
                      {action.effectiveUntil && ` — ${formatDate(action.effectiveUntil)}`}
                    </span>
                  </div>

                  <p className="text-body font-medium text-ink">{action.violation}</p>

                  <div className="rounded-md border border-border bg-surface-muted p-3">
                    <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
                      Decision
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-small text-ink">
                      {action.decision}
                    </p>
                  </div>

                  <details>
                    <summary className="cursor-pointer text-caption font-medium text-brand-700 dark:text-brand-300">
                      Read the full findings
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap text-small text-ink-muted">
                      {action.description}
                    </p>
                  </details>

                  {openAppeal && (
                    <Notice tone="info" title={`Appeal ${openAppeal.referenceNumber}`}>
                      <p className="text-small">
                        Status: <StatusBadge status={openAppeal.status} /> · lodged{" "}
                        {formatDate(openAppeal.createdAt)}
                      </p>
                      {openAppeal.hearingScheduledAt && (
                        <p className="mt-1 text-small">
                          Hearing scheduled for {formatDate(openAppeal.hearingScheduledAt)}.
                        </p>
                      )}
                      {openAppeal.decision && (
                        <p className="mt-1 whitespace-pre-wrap text-small">
                          {openAppeal.decision}
                        </p>
                      )}
                    </Notice>
                  )}

                  {appealDays !== null && (
                    <p
                      className={
                        appealDays >= 0
                          ? "text-caption text-warning-ink"
                          : "text-caption text-ink-muted"
                      }
                    >
                      {appealDays >= 0
                        ? `Appeal deadline: ${formatDate(action.appealDeadline!)} (${appealDays} days remaining). Permitted grounds: procedural unfairness, new evidence, or disproportionate sanction. Appealing does not suspend the sanction.`
                        : `Appeal window closed on ${formatDate(action.appealDeadline!)}.`}
                    </p>
                  )}

                  {canAppeal && (
                    <div>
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
        </Card>
      )}
    </div>
  );
}
