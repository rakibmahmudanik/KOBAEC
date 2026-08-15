import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, Gavel, Scale, Clock } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatsCard } from "@/components/shared/stats-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { formatDate, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Disciplinary actions" };
export const dynamic = "force-dynamic";

export default async function DisciplinaryPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string }>;
}) {
  await requirePermission("disciplinary.view");
  const params = await searchParams;

  const where: Prisma.DisciplinaryActionWhereInput = {
    ...(params.type
      ? { type: params.type as Prisma.EnumDisciplinaryActionTypeFilter["equals"] }
      : {}),
    ...(params.status
      ? { status: params.status as Prisma.EnumDisciplinaryStatusFilter["equals"] }
      : {}),
  };

  const [actions, counts, openAppeals] = await Promise.all([
    prisma.disciplinaryAction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 60,
      select: {
        id: true,
        referenceNumber: true,
        type: true,
        status: true,
        violation: true,
        effectiveFrom: true,
        effectiveUntil: true,
        appealDeadline: true,
        agency: { select: { id: true, name: true, membershipId: true } },
        issuedBy: { select: { name: true } },
        complaint: { select: { id: true, referenceNumber: true } },
        _count: { select: { appeals: true } },
      },
    }),
    prisma.disciplinaryAction.groupBy({ by: ["status"], _count: true }),
    prisma.appeal.count({
      where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "HEARING_SCHEDULED"] } },
    }),
  ]);

  const countOf = (status: string) =>
    counts.find((c) => c.status === status)?._count ?? 0;

  return (
    <>
      <PageHeader
        title="Disciplinary actions"
        description="Sanctions issued under the Disciplinary Policy. These records are permanent and survive closure of the complaint that produced them."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Disciplinary" }]}
      />

      <Alert variant="warning" className="mb-6" title="Permanent record">
        A disciplinary action is never deleted. An overturned action is marked overturned,
        not erased — the fact that it was issued, and then overturned on appeal, is itself
        part of the member&apos;s history.
      </Alert>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Active sanctions"
          value={countOf("ACTIVE")}
          icon={ShieldAlert}
          tone={countOf("ACTIVE") > 0 ? "danger" : "default"}
        />
        <StatsCard
          label="Under appeal"
          value={countOf("APPEALED")}
          icon={Scale}
          tone={countOf("APPEALED") > 0 ? "warning" : "default"}
        />
        <StatsCard
          label="Open appeals"
          value={openAppeals}
          icon={Gavel}
          tone={openAppeals > 0 ? "warning" : "default"}
          hint="Awaiting a decision"
        />
        <StatsCard label="Served or expired" value={countOf("SERVED") + countOf("EXPIRED")} icon={Clock} />
      </div>

      <FilterBar>
        <FilterSelect
          paramName="type"
          label="Sanction"
          allLabel="All sanctions"
          options={[
            { value: "NOTICE", label: "Notice" },
            { value: "FIRST_WARNING", label: "First warning" },
            { value: "FINAL_WARNING", label: "Final warning" },
            { value: "TEMPORARY_SUSPENSION", label: "Temporary suspension" },
            { value: "MEMBERSHIP_TERMINATION", label: "Termination" },
          ]}
        />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "ACTIVE", label: "Active" },
            { value: "APPEALED", label: "Under appeal" },
            { value: "OVERTURNED", label: "Overturned" },
            { value: "SERVED", label: "Served" },
            { value: "EXPIRED", label: "Expired" },
          ]}
        />
      </FilterBar>

      {actions.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No disciplinary actions"
          description="Sanctions are issued from a complaint under investigation, or directly from a member's record."
        />
      ) : (
        <ul className="space-y-3">
          {actions.map((action) => {
            const appealDays = action.appealDeadline
              ? daysUntil(action.appealDeadline)
              : null;
            const appealOpen =
              action.status === "ACTIVE" && appealDays !== null && appealDays >= 0;

            return (
              <li key={action.id}>
                <Link href={`/admin/disciplinary/${action.id}`} className="group block">
                  <Card
                    className={
                      action.status === "ACTIVE" &&
                      ["TEMPORARY_SUSPENSION", "MEMBERSHIP_TERMINATION"].includes(action.type)
                        ? "border-red-200 transition-shadow group-hover:shadow-md dark:border-red-900"
                        : "transition-shadow group-hover:shadow-md"
                    }
                  >
                    <CardContent className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={action.type} />
                        <StatusBadge status={action.status} showIcon={false} />
                        {action._count.appeals > 0 && (
                          <Badge variant="info">
                            {action._count.appeals}{" "}
                            {action._count.appeals === 1 ? "appeal" : "appeals"}
                          </Badge>
                        )}
                        {appealOpen && (
                          <Badge variant="warning">
                            Appeal window: {appealDays}d left
                          </Badge>
                        )}
                        <span className="ml-auto font-mono text-xs text-muted-foreground">
                          {action.referenceNumber}
                        </span>
                      </div>

                      <h3 className="mt-2 font-medium group-hover:text-primary">
                        {action.agency.name}
                        <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                          {action.agency.membershipId}
                        </span>
                      </h3>

                      <p className="mt-1 text-sm text-muted-foreground">
                        {action.violation}
                      </p>

                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                        <span>Effective {formatDate(action.effectiveFrom)}</span>
                        {action.effectiveUntil && (
                          <span>· until {formatDate(action.effectiveUntil)}</span>
                        )}
                        <span>· issued by {action.issuedBy.name}</span>
                        {action.complaint && (
                          <span className="font-mono">
                            · from {action.complaint.referenceNumber}
                          </span>
                        )}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
