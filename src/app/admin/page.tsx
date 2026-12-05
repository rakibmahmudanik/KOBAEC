import {
  AlertOctagon,
  ArrowRight,
  Ban,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  FileCheck2,
  ScrollText,
  Vote,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  ActivityTimeline,
  type TimelineItem,
} from "@/components/shared/activity-timeline";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatsCard } from "@/components/shared/stats-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import { formatDate, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireStaff();

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    totalMembers,
    activeMembers,
    pendingApplications,
    suspendedMembers,
    renewalsDue,
    openComplaints,
    upcomingMeetings,
    openVotes,
    agenciesPendingPolicies,
    recentApplications,
    recentAudit,
    expiringSoon,
  ] = await Promise.all([
    prisma.agency.count({
      where: { deletedAt: null, membershipId: { not: null } },
    }),
    prisma.agency.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.membershipApplication.count({
      where: {
        deletedAt: null,
        status: {
          in: [
            "SUBMITTED",
            "UNDER_REVIEW",
            "DOCUMENTS_REQUIRED",
            "INTERVIEW_REQUIRED",
            "EXECUTIVE_REVIEW",
          ],
        },
      },
    }),
    prisma.agency.count({ where: { deletedAt: null, status: "SUSPENDED" } }),
    prisma.membership.count({
      where: {
        deletedAt: null,
        status: { in: ["ACTIVE", "RENEWAL_DUE"] },
        expiryDate: { gte: now, lte: in30Days },
      },
    }),
    prisma.complaint.count({
      where: {
        deletedAt: null,
        status: { notIn: ["RESOLVED", "CLOSED", "DISMISSED"] },
      },
    }),
    prisma.meeting.count({
      where: {
        deletedAt: null,
        status: "SCHEDULED",
        scheduledAt: { gte: now },
      },
    }),
    prisma.vote.count({ where: { deletedAt: null, status: "OPEN" } }),
    countAgenciesWithPendingPolicies(),
    prisma.membershipApplication.findMany({
      where: { deletedAt: null, status: { not: "DRAFT" } },
      orderBy: { submittedAt: "desc" },
      take: 6,
      select: {
        id: true,
        referenceNumber: true,
        agencyName: true,
        city: true,
        status: true,
        submittedAt: true,
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        description: true,
        entityType: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    prisma.membership.findMany({
      where: {
        deletedAt: null,
        status: { in: ["ACTIVE", "RENEWAL_DUE"] },
        expiryDate: { gte: now, lte: in30Days },
      },
      orderBy: { expiryDate: "asc" },
      take: 5,
      select: {
        id: true,
        expiryDate: true,
        agency: { select: { id: true, name: true, membershipId: true } },
      },
    }),
  ]);

  const timeline: TimelineItem[] = recentAudit.map((log) => ({
    id: log.id,
    title: log.description,
    actor: log.user?.name ?? "System",
    timestamp: log.createdAt,
    tone:
      log.action === "SUSPEND" || log.action === "TERMINATE"
        ? "danger"
        : log.action === "APPROVE"
          ? "success"
          : log.action === "REJECT"
            ? "warning"
            : "default",
  }));

  return (
    <>
      <PageHeader
        title={`Good ${greeting()}, ${user.name.split(" ")[0]}`}
        description="Association status at a glance. Items needing action are highlighted."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/announcements/new">Publish a notice</Link>
            </Button>
            <Button asChild>
              <Link href="/admin/applications">Review applications</Link>
            </Button>
          </>
        }
      />

      {/* Primary membership figures */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Total members"
          value={totalMembers}
          icon={Building2}
          href="/admin/members"
          hint="All time, excluding drafts"
        />
        <StatsCard
          label="Active members"
          value={activeMembers}
          icon={CheckCircle2}
          tone="success"
          href="/admin/members?status=ACTIVE"
        />
        <StatsCard
          label="Pending applications"
          value={pendingApplications}
          icon={FileCheck2}
          tone={pendingApplications > 0 ? "warning" : "default"}
          href="/admin/applications"
          hint={pendingApplications > 0 ? "Awaiting review" : "Nothing waiting"}
        />
        <StatsCard
          label="Suspended"
          value={suspendedMembers}
          icon={Ban}
          tone={suspendedMembers > 0 ? "danger" : "default"}
          href="/admin/members?status=SUSPENDED"
        />
      </div>

      {/* Attention items */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatsCard
          label="Renewals due"
          value={renewalsDue}
          icon={CalendarClock}
          tone={renewalsDue > 0 ? "warning" : "default"}
          href="/admin/members?renewal=due"
          hint="Next 30 days"
        />
        <StatsCard
          label="Open complaints"
          value={openComplaints}
          icon={AlertOctagon}
          tone={openComplaints > 0 ? "danger" : "default"}
          href="/admin/complaints"
        />
        <StatsCard
          label="Policies pending"
          value={agenciesPendingPolicies}
          icon={ScrollText}
          tone={agenciesPendingPolicies > 0 ? "warning" : "default"}
          href="/admin/policies"
          hint="Agencies yet to accept"
        />
        <StatsCard
          label="Upcoming meetings"
          value={upcomingMeetings}
          icon={CalendarDays}
          href="/admin/meetings"
        />
        <StatsCard
          label="Open votes"
          value={openVotes}
          icon={Vote}
          href="/admin/votes"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Recent applications */}
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Recent applications</CardTitle>
            <Link
              href="/admin/applications"
              className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              View all <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentApplications.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title="No applications yet"
                description="Applications submitted through the public site appear here."
                compact
              />
            ) : (
              <ul className="divide-y divide-border">
                {recentApplications.map((app) => (
                  <li key={app.id}>
                    <Link
                      href={`/admin/applications/${app.id}`}
                      className="flex flex-wrap items-center gap-2 py-3 first:pt-0 last:pb-0 hover:opacity-80 sm:flex-nowrap sm:gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {app.agencyName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <span className="font-mono">
                            {app.referenceNumber}
                          </span>{" "}
                          · {app.city} · {relativeTime(app.submittedAt)}
                        </p>
                      </div>
                      <StatusBadge status={app.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Expiring memberships */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Expiring soon</CardTitle>
          </CardHeader>
          <CardContent>
            {expiringSoon.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No memberships expiring"
                description="Nothing lapses in the next 30 days."
                compact
              />
            ) : (
              <ul className="space-y-3">
                {expiringSoon.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/admin/members/${m.agency.id}`}
                      className="block hover:opacity-80"
                    >
                      <p className="truncate text-sm font-medium">
                        {m.agency.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">
                          {m.agency.membershipId}
                        </span>{" "}
                        · expires{" "}
                        {formatDate(m.expiryDate, {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Administrative activity */}
      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Recent administrative activity</CardTitle>
          <Link
            href="/admin/audit"
            className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Full audit log <ArrowRight className="size-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          <ActivityTimeline
            items={timeline}
            emptyTitle="No administrative activity recorded yet"
          />
        </CardContent>
      </Card>
    </>
  );
}

/**
 * Counts agencies that have not accepted every published policy version
 * requiring acknowledgement. Done in SQL rather than in application code so
 * the dashboard stays one round trip regardless of member count.
 */
async function countAgenciesWithPendingPolicies(): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(DISTINCT a.id)::bigint AS count
    FROM agencies a
    CROSS JOIN policy_versions pv
    JOIN policies p ON p.id = pv."policyId" AND p."deletedAt" IS NULL
    WHERE a."deletedAt" IS NULL
      AND a.status = 'ACTIVE'
      AND pv.status = 'PUBLISHED'
      AND pv."requiresAcknowledgement" = true
      AND NOT EXISTS (
        SELECT 1 FROM policy_acceptances pa
        WHERE pa."agencyId" = a.id AND pa."policyVersionId" = pv.id
      )
  `;
  return Number(rows[0]?.count ?? 0);
}

function greeting(): string {
  // Dhaka time — the association operates on BST.
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Dhaka",
    }).format(new Date()),
  );
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}
