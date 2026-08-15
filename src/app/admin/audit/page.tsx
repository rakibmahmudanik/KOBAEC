import type { Metadata } from "next";
import { Lock } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Pagination, type Column } from "@/components/shared/data-table";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { formatDateTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

/** Actions that change who can do what, or a member's standing — worth colour. */
const HIGH_IMPACT = new Set([
  "SUSPEND",
  "TERMINATE",
  "DELETE",
  "PERMISSION_CHANGE",
  "ROLE_CHANGE",
]);

type Row = {
  id: string;
  action: string;
  entityType: string;
  entityLabel: string | null;
  description: string;
  actor: string;
  ipAddress: string | null;
  createdAt: Date;
};

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; action?: string; entity?: string; page?: string }>;
}) {
  await requirePermission("audit.view");

  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.AuditLogWhereInput = {
    ...(params.action
      ? { action: params.action as Prisma.EnumAuditActionFilter["equals"] }
      : {}),
    ...(params.entity ? { entityType: params.entity } : {}),
    ...(params.q
      ? {
          OR: [
            { description: { contains: params.q, mode: "insensitive" } },
            { entityLabel: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [logs, total, entityTypes] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityLabel: true,
        description: true,
        ipAddress: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      select: { entityType: true },
      distinct: ["entityType"],
      orderBy: { entityType: "asc" },
    }),
  ]);

  const rows: Row[] = logs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityLabel: log.entityLabel,
    description: log.description,
    actor: log.user?.name ?? "System",
    ipAddress: log.ipAddress,
    createdAt: log.createdAt,
  }));

  const columns: Column<Row>[] = [
    {
      key: "description",
      header: "Event",
      cell: (row) => (
        <span className="block max-w-md">
          <span className="block text-sm font-normal">{row.description}</span>
          {row.entityLabel && (
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {row.entityType}: {row.entityLabel}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      cell: (row) => (
        <Badge variant={HIGH_IMPACT.has(row.action) ? "danger" : "neutral"}>
          {humanizeEnum(row.action)}
        </Badge>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      cell: (row) => row.actor,
      hideOnMobile: true,
    },
    {
      key: "ip",
      header: "IP",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.ipAddress ?? "—"}
        </span>
      ),
      hideOnMobile: true,
    },
    {
      key: "time",
      header: "When",
      cell: (row) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Audit log"
        description="A permanent record of administrative actions across the platform."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Audit log" }]}
      />

      <Alert variant="info" className="mb-5" title="This log is append-only">
        <span className="flex items-start gap-1.5">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          No interface exists to edit or delete audit entries, and the production database
          role holds no UPDATE or DELETE grant on this table. Entries are retained
          indefinitely.
        </span>
      </Alert>

      <FilterBar>
        <SearchInput placeholder="Search events…" className="w-full sm:max-w-sm" />
        <FilterSelect
          paramName="action"
          label="Action"
          allLabel="All actions"
          options={[
            { value: "CREATE", label: "Create" },
            { value: "UPDATE", label: "Update" },
            { value: "DELETE", label: "Delete" },
            { value: "APPROVE", label: "Approve" },
            { value: "REJECT", label: "Reject" },
            { value: "SUSPEND", label: "Suspend" },
            { value: "TERMINATE", label: "Terminate" },
            { value: "REINSTATE", label: "Reinstate" },
            { value: "PUBLISH", label: "Publish" },
            { value: "LOGIN", label: "Login" },
            { value: "LOGIN_FAILED", label: "Failed login" },
            { value: "PERMISSION_CHANGE", label: "Permission change" },
            { value: "ROLE_CHANGE", label: "Role change" },
            { value: "DOWNLOAD", label: "Download" },
          ]}
        />
        <FilterSelect
          paramName="entity"
          label="Entity"
          allLabel="All entities"
          options={entityTypes.map((e) => ({ value: e.entityType, label: e.entityType }))}
        />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        emptyTitle="No audit entries match those filters"
        emptyDescription="Administrative actions are recorded here as they happen."
      />

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        baseUrl="/admin/audit"
        searchParams={params}
      />
    </>
  );
}
