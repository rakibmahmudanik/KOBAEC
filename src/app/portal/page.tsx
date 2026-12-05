import type { Metadata } from "next";
import Link from "next/link";
import {
  Megaphone,
  ScrollText,
  CalendarDays,
  MessagesSquare,
  AlertOctagon,
  BadgeCheck,
  ArrowRight,
  ShieldCheck,
  Download,
} from "lucide-react";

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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { PageHeader } from "@/components/shared/page-header";
import { StatsCard } from "@/components/shared/stats-card";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, daysUntil, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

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

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.agency!.name}`}
        description="Your membership status, outstanding actions and the latest from KOBAEC."
        actions={
          membership?.certificateSerial ? (
            <Button asChild variant="outline">
              <Link href="/portal/membership/certificate">
                <Download className="size-4" />
                Membership certificate
              </Link>
            </Button>
          ) : undefined
        }
      />

      {/* ── Membership summary strip ────────────────────────────────────── */}
      <Card className="mb-6 overflow-hidden">
        <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <SummaryCell label="Member ID">
            <span className="font-mono text-base font-semibold">
              {user.agency!.membershipId ?? "—"}
            </span>
          </SummaryCell>
          <SummaryCell label="Membership status">
            <StatusBadge status={user.agency!.status} />
          </SummaryCell>
          <SummaryCell label="Good standing">
            <BooleanBadge value={goodStanding} />
          </SummaryCell>
          <SummaryCell label="Expires">
            <span className="text-sm font-medium">
              {membership ? formatDate(membership.expiryDate) : "—"}
            </span>
            {typeof daysToExpiry === "number" && daysToExpiry <= 60 && daysToExpiry >= 0 && (
              <span className="mt-0.5 block text-xs text-amber-600 dark:text-amber-400">
                in {daysToExpiry} days
              </span>
            )}
          </SummaryCell>
        </div>
      </Card>

      {/* ── Actions needed ──────────────────────────────────────────────── */}
      {pendingPolicies.length > 0 && (
        <Alert
          variant="warning"
          className="mb-5"
          title={`${pendingPolicies.length} ${pendingPolicies.length === 1 ? "policy requires" : "policies require"} your acknowledgement`}
        >
          <p>
            KOBAEC policies must be formally accepted by your agency. Unacknowledged
            policies affect your good-standing status.
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link href="/portal/policies">Review and accept</Link>
          </Button>
        </Alert>
      )}

      {typeof daysToExpiry === "number" && daysToExpiry <= 30 && daysToExpiry >= 0 && (
        <Alert
          variant="warning"
          className="mb-5"
          title={`Membership expires in ${daysToExpiry} days`}
        >
          <p>
            Renew before {formatDate(membership!.expiryDate)} to keep portal access and
            your public directory listing uninterrupted.
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link href="/portal/membership/renew">Start renewal</Link>
          </Button>
        </Alert>
      )}

      {!goodStanding && standing.failed.length > 0 && (
        <Alert variant="warning" className="mb-5" title="Compliance items need attention">
          <ul className="mt-1 space-y-1">
            {standing.failed.map((key) => (
              <li key={key}>
                — {STANDING_CHECKS[key]}: {standing.detail[key]?.note}
              </li>
            ))}
          </ul>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/portal/compliance">View compliance detail</Link>
          </Button>
        </Alert>
      )}

      {/* ── Cards ───────────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatsCard
          label="New announcements"
          value={unreadAnnouncements}
          icon={Megaphone}
          tone={unreadAnnouncements > 0 ? "info" : "default"}
          href="/portal/announcements"
          hint={unreadAnnouncements > 0 ? "Unread" : "All read"}
        />
        <StatsCard
          label="Policies to accept"
          value={pendingPolicies.length}
          icon={ScrollText}
          tone={pendingPolicies.length > 0 ? "warning" : "success"}
          href="/portal/policies"
        />
        <StatsCard
          label="Upcoming meetings"
          value={upcomingMeetings}
          icon={CalendarDays}
          href="/portal/meetings"
        />
        <StatsCard
          label="Unread messages"
          value={unreadMessages}
          icon={MessagesSquare}
          href="/portal/messages"
        />
        <StatsCard
          label="Open complaints"
          value={openComplaints}
          icon={AlertOctagon}
          tone={openComplaints > 0 ? "danger" : "default"}
          href="/portal/complaints"
        />
        <StatsCard
          label="Membership"
          value={membership ? humanizeEnum(membership.status) : "—"}
          icon={BadgeCheck}
          tone={membership?.status === "ACTIVE" ? "success" : "warning"}
          href="/portal/membership"
          hint={membership?.feePaid ? "Fee paid" : "Fee outstanding"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Announcements */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Latest announcements</CardTitle>
            <Link
              href="/portal/announcements"
              className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              View all <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                description="Notices published by KOBAEC appear here."
                compact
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
                        <span className="text-xs text-muted-foreground">
                          {humanizeEnum(item.category)}
                        </span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {relativeTime(item.publishedAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium leading-snug">
                        {item.title}
                      </p>
                      {item.summary && (
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {item.summary}
                        </p>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Compliance snapshot */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Compliance</CardTitle>
            <Link
              href="/portal/compliance"
              className="text-sm font-medium text-primary hover:underline"
            >
              Detail
            </Link>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-3">
              <ShieldCheck
                className={
                  goodStanding
                    ? "size-5 text-emerald-600 dark:text-emerald-400"
                    : "size-5 text-amber-600 dark:text-amber-400"
                }
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium">
                  {goodStanding ? "In good standing" : humanizeEnum(standing.standing)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {standing.passed.length} of{" "}
                  {standing.passed.length + standing.failed.length} checks passing
                </p>
              </div>
            </div>

            <ul className="space-y-2.5">
              {(Object.keys(standing.detail) as (keyof typeof STANDING_CHECKS)[]).map(
                (key) => (
                  <li key={key} className="flex items-start gap-2 text-sm">
                    <BooleanBadge
                      value={standing.detail[key].passed}
                      trueLabel="Pass"
                      falseLabel="Fail"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug">{STANDING_CHECKS[key]}</span>
                      {!standing.detail[key].passed && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {standing.detail[key].note}
                        </span>
                      )}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function SummaryCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
