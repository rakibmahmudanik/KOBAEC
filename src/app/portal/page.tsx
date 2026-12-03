import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Download } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { totalUnreadMessages } from "@/actions/messages";
import { evaluateStanding, STANDING_CHECKS } from "@/lib/good-standing";
import {
  getPendingPolicyVersions,
  getVisibleAnnouncements,
  countUnreadAnnouncements,
  getCurrentMembership,
} from "@/lib/queries/portal";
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
import { humanizeEnum, relativeTime } from "@/lib/utils";
import { daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function fixHrefForCheck(check: string): string {
  switch (check) {
    case "POLICIES_ACCEPTED":
      return "/portal/policies";
    case "DOCUMENTS_VALID":
      return "/portal/agency";
    case "FEE_PAID":
    case "MEMBERSHIP_ACTIVE":
      return "/portal/membership";
    default:
      return "/portal/compliance";
  }
}

export default async function PortalDashboardPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  const [
    standing,
    membership,
    pendingPolicies,
    announcements,
    unreadAnnouncements,
    openComplaints,
    upcomingMeetings,
    unreadMessages,
  ] = await Promise.all([
    evaluateStanding(agencyId),
    getCurrentMembership(agencyId),
    getPendingPolicyVersions(agencyId),
    getVisibleAnnouncements(agencyId, { take: 4 }),
    countUnreadAnnouncements(agencyId, user.id),
    prisma.complaint.count({
      where: {
        deletedAt: null,
        status: { notIn: ["RESOLVED", "CLOSED", "DISMISSED"] },
        OR: [{ complainantAgencyId: agencyId }, { respondentAgencyId: agencyId }],
      },
    }),
    prisma.meeting.count({
      where: { deletedAt: null, status: "SCHEDULED", scheduledAt: { gte: new Date() } },
    }),
    totalUnreadMessages(user.id),
  ]);

  const daysToExpiry = membership ? daysUntil(membership.expiryDate) : null;
  const goodStanding = standing.standing === "GOOD_STANDING";
  const isRestricted =
    user.agency!.status === "SUSPENDED" || user.agency!.status === "TERMINATED";

  // Build ordered "Needs your action" items before standing and notices.
  const actionItems: {
    id: string;
    title: string;
    detail: string;
    href: string;
    cta: string;
  }[] = [];

  if (pendingPolicies.length > 0) {
    actionItems.push({
      id: "policies",
      title: `${pendingPolicies.length} ${pendingPolicies.length === 1 ? "policy requires" : "policies require"} acknowledgement`,
      detail: "Published policies must be acknowledged by the agency owner.",
      href: "/portal/policies",
      cta: "Review policies",
    });
  }

  if (typeof daysToExpiry === "number" && daysToExpiry <= 60) {
    actionItems.push({
      id: "renewal",
      title:
        daysToExpiry >= 0
          ? `Membership expires in ${daysToExpiry} days`
          : `Membership expired on ${formatDate(membership!.expiryDate)}`,
      detail: "Submit renewal payment and updated trade licence to keep standing active.",
      href: "/portal/membership/renew",
      cta: "Renew membership",
    });
  }

  if (!goodStanding && standing.failed.length > 0) {
    actionItems.push({
      id: "compliance",
      title: `${standing.failed.length} compliance ${standing.failed.length === 1 ? "check is" : "checks are"} not passing`,
      detail: standing.failed.map((k) => STANDING_CHECKS[k]).join(" · "),
      href: "/portal/compliance",
      cta: "Resolve items",
    });
  }

  if (openComplaints > 0) {
    actionItems.push({
      id: "complaints",
      title: `${openComplaints} open ${openComplaints === 1 ? "complaint" : "complaints"}`,
      detail: "Check status updates or respond within required deadlines.",
      href: "/portal/complaints",
      cta: "Open complaints",
    });
  }

  if (unreadMessages > 0) {
    actionItems.push({
      id: "messages",
      title: `${unreadMessages} unread ${unreadMessages === 1 ? "message" : "messages"}`,
      detail: "Correspondence with KOBAEC secretariat.",
      href: "/portal/messages",
      cta: "Read messages",
    });
  }

  const standingChecks = (
    Object.keys(standing.detail) as (keyof typeof STANDING_CHECKS)[]
  ).map((key) => ({
    label: STANDING_CHECKS[key],
    passed: standing.detail[key].passed,
    reason: standing.detail[key].passed ? undefined : standing.detail[key].note,
    fix: !standing.detail[key].passed ? (
      <Link
        href={fixHrefForCheck(key)}
        className={buttonClass({ variant: "secondary", size: "sm" })}
      >
        Fix
      </Link>
    ) : undefined,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${user.agency!.name}`}
        description="Membership standing, required actions, and recent KOBAEC notices."
        actions={
          membership?.certificateSerial ? (
            <Link
              href="/portal/membership/certificate"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              <Download className="size-4" aria-hidden="true" />
              Certificate
            </Link>
          ) : undefined
        }
      />

      {/* 1. Suspension / standing restriction notice */}
      {!isRestricted && !goodStanding && (
        <Notice tone="warning" title="Good standing needs attention">
          Your agency has {standing.failed.length} incomplete compliance{" "}
          {standing.failed.length === 1 ? "check" : "checks"}. Public verification
          reflects standing status until resolved.
        </Notice>
      )}

      {/* 2. Needs your action */}
      <section aria-labelledby="portal-actions-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="portal-actions-heading" className="text-h3 text-ink">
            Needs your action
          </h2>
          <span className="text-caption tabular-nums text-ink-muted">
            {actionItems.length} pending
          </span>
        </div>

        {actionItems.length === 0 ? (
          <Card className="flex items-center gap-3 p-4">
            <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
            <p className="text-small text-ink">
              All required agency actions are up to date.
            </p>
          </Card>
        ) : (
          <Card className="divide-y divide-border p-0">
            {actionItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0">
                  <p className="text-body font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-small text-ink-muted">{item.detail}</p>
                </div>
                <Link
                  href={item.href}
                  className={buttonClass({ variant: "secondary", size: "sm" })}
                >
                  {item.cta}
                </Link>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* 3. Standing: the six checks with pass/fail and fix link */}
      <section aria-labelledby="portal-standing-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="portal-standing-heading" className="text-h3 text-ink">
            Standing checklist
          </h2>
          <Link
            href="/portal/compliance"
            className="text-small font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            Full compliance record
          </Link>
        </div>
        <StandingChecklist checks={standingChecks} />
      </section>

      {/* 4. Membership term and certificate */}
      <section aria-labelledby="portal-term-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="portal-term-heading" className="text-h3 text-ink">
            Membership term and certificate
          </h2>
          <Link
            href="/portal/membership"
            className="text-small font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            Membership overview
          </Link>
        </div>

        <Card className="space-y-5">
          <Facts
            items={[
              {
                label: "Member ID",
                value: (
                  <span className="font-mono">
                    {user.agency!.membershipId ?? "—"}
                  </span>
                ),
              },
              {
                label: "Membership status",
                value: <StatusBadge status={user.agency!.status} />,
              },
              {
                label: "Good standing",
                value: (
                  <StatusBadge
                    status={goodStanding ? "GOOD_STANDING" : "ACTION_REQUIRED"}
                    label={goodStanding ? "Good standing" : humanizeEnum(standing.standing)}
                  />
                ),
              },
              {
                label: "Valid until",
                value: membership ? formatDate(membership.expiryDate) : "—",
              },
              {
                label: "Fee status",
                value: membership ? (membership.feePaid ? "Paid" : "Outstanding") : "—",
              },
              {
                label: "Upcoming meetings",
                value: `${upcomingMeetings} scheduled`,
              },
            ]}
          />

          <div className="flex flex-wrap gap-2.5 border-t border-border pt-4">
            {membership?.certificateSerial && (
              <Link
                href="/portal/membership/certificate"
                className={buttonClass({ variant: "primary", size: "sm" })}
              >
                <Download className="size-4" aria-hidden="true" />
                View printable certificate
              </Link>
            )}
            <Link
              href="/portal/membership/renew"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              Renewal options
            </Link>
          </div>
        </Card>
      </section>

      {/* 5. Notices */}
      <section aria-labelledby="portal-notices-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="portal-notices-heading" className="text-h3 text-ink">
            Notices {unreadAnnouncements > 0 ? `(${unreadAnnouncements} unread)` : ""}
          </h2>
          <Link
            href="/portal/announcements"
            className="inline-flex items-center gap-1 text-small font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            All announcements
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <Card>
          {announcements.length === 0 ? (
            <EmptyState
              title="No notices yet"
              description="Announcements and circulars published by KOBAEC appear here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {announcements.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/portal/announcements/${item.slug}`}
                    className="block py-3 first:pt-0 last:pb-0 hover:opacity-80"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.priority} />
                      <span className="text-caption text-ink-muted">
                        {humanizeEnum(item.category)}
                      </span>
                      <span className="ml-auto text-caption text-ink-muted">
                        {relativeTime(item.publishedAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-body font-medium text-ink">
                      {item.title}
                    </p>
                    {item.summary && (
                      <p className="mt-0.5 line-clamp-2 text-small text-ink-muted">
                        {item.summary}
                      </p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
