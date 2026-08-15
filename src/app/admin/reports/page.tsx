import type { Metadata } from "next";
import { BarChart3, Building2, MapPin, ScrollText, Wallet, Download } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatsCard } from "@/components/shared/stats-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import type { PermissionKey } from "@/lib/permissions";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

const EXPORTS: { slug: string; label: string; permission: PermissionKey }[] = [
  { slug: "members", label: "Member agencies", permission: "members.export" },
  { slug: "policy-acceptance", label: "Policy acceptance", permission: "reports.export" },
  { slug: "renewals", label: "Renewals and payments", permission: "reports.export" },
  { slug: "vote-participation", label: "Voting participation", permission: "reports.export" },
  { slug: "meeting-attendance", label: "Meeting attendance", permission: "reports.export" },
];

export default async function ReportsPage() {
  const user = await requirePermission("reports.view");

  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    byStatus,
    byStanding,
    byCity,
    byType,
    totalAgencies,
    renewalsDue,
    feesOutstanding,
    policyStats,
  ] = await Promise.all([
    prisma.agency.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: true,
    }),
    prisma.agency.groupBy({
      by: ["standingStatus"],
      where: { deletedAt: null },
      _count: true,
    }),
    prisma.agency.groupBy({
      by: ["city"],
      where: { deletedAt: null, status: "ACTIVE" },
      _count: true,
      orderBy: { _count: { city: "desc" } },
      take: 10,
    }),
    prisma.membership.groupBy({
      by: ["type"],
      where: { deletedAt: null, status: "ACTIVE" },
      _count: true,
    }),
    prisma.agency.count({ where: { deletedAt: null } }),
    prisma.membership.count({
      where: {
        deletedAt: null,
        status: { in: ["ACTIVE", "RENEWAL_DUE"] },
        expiryDate: { gte: now, lte: in30 },
      },
    }),
    prisma.membership.count({
      where: { deletedAt: null, status: "ACTIVE", feePaid: false },
    }),
    prisma.policyVersion.findMany({
      where: { status: "PUBLISHED", requiresAcknowledgement: true },
      select: {
        id: true,
        version: true,
        policy: { select: { title: true } },
        _count: { select: { acceptances: true } },
      },
    }),
  ]);

  const activeMembers =
    byStatus.find((s) => s.status === "ACTIVE")?._count ?? 0;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Membership, compliance and financial figures across the association."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Reports" }]}
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="size-4 text-muted-foreground" aria-hidden="true" />
            Export data
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            CSV downloads open in Excel or Google Sheets. Every export is recorded in the
            audit log.
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {EXPORTS.filter((e) => user.permissions.has(e.permission)).map((exportDef) => (
              <Button key={exportDef.slug} asChild variant="outline" size="sm">
                <a href={`/api/export/${exportDef.slug}`}>
                  <Download className="size-3.5" />
                  {exportDef.label}
                </a>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard label="Total agencies" value={totalAgencies} icon={Building2} />
        <StatsCard
          label="Active members"
          value={activeMembers}
          icon={Building2}
          tone="success"
        />
        <StatsCard
          label="Renewals due (30 days)"
          value={renewalsDue}
          icon={Wallet}
          tone={renewalsDue > 0 ? "warning" : "default"}
        />
        <StatsCard
          label="Fees outstanding"
          value={feesOutstanding}
          icon={Wallet}
          tone={feesOutstanding > 0 ? "danger" : "default"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Breakdown
          icon={BarChart3}
          title="Members by status"
          rows={byStatus.map((s) => ({ label: humanizeEnum(s.status), value: s._count }))}
          total={totalAgencies}
        />
        <Breakdown
          icon={BarChart3}
          title="Members by good standing"
          rows={byStanding.map((s) => ({
            label: humanizeEnum(s.standingStatus),
            value: s._count,
          }))}
          total={totalAgencies}
        />
        <Breakdown
          icon={MapPin}
          title="Active members by city"
          rows={byCity.map((c) => ({ label: c.city, value: c._count }))}
          total={activeMembers}
        />
        <Breakdown
          icon={Building2}
          title="Active memberships by type"
          rows={byType.map((t) => ({ label: humanizeEnum(t.type), value: t._count }))}
          total={activeMembers}
        />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScrollText className="size-4 text-muted-foreground" aria-hidden="true" />
            Policy acceptance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {policyStats.length === 0 ? (
            <EmptyState
              title="No policies require acknowledgement"
              description="Publish a policy version with acknowledgement required to track acceptance here."
              compact
            />
          ) : (
            <ul className="space-y-3">
              {policyStats.map((version) => {
                const accepted = version._count.acceptances;
                const pending = Math.max(0, activeMembers - accepted);
                const percent =
                  activeMembers > 0 ? Math.round((accepted / activeMembers) * 100) : 0;

                return (
                  <li key={version.id}>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 font-medium">
                        {version.policy.title}{" "}
                        <span className="font-normal text-muted-foreground">
                          v{version.version}
                        </span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {accepted} accepted · {pending} pending
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${version.policy.title} acceptance`}
                    >
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Breakdown({
  icon: Icon,
  title,
  rows,
  total,
}: {
  icon: React.ElementType;
  title: string;
  rows: { label: string; value: number }[];
  total: number;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState title="No data" compact />
        ) : (
          <ul className="space-y-2.5">
            {rows.map((row) => {
              const percent = total > 0 ? Math.round((row.value / total) * 100) : 0;
              return (
                <li key={row.label}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span>{row.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.value} ({percent}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
