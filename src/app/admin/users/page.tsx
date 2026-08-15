import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { requires2FA } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Pagination, type Column } from "@/components/shared/data-table";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Users & roles" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

type Row = {
  id: string;
  name: string;
  email: string;
  systemRole: string;
  status: string;
  agencyName: string | null;
  twoFactorEnabled: boolean;
  lastLoginAt: Date | null;
};

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }>;
}) {
  await requirePermission("users.view");

  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(params.role
      ? { systemRole: params.role as Prisma.EnumSystemRoleFilter["equals"] }
      : {}),
    ...(params.status
      ? { status: params.status as Prisma.EnumUserStatusFilter["equals"] }
      : {}),
    ...(params.q
      ? {
          OR: [
            { name: { contains: params.q, mode: "insensitive" } },
            { email: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [users, total, staffWithout2FA] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ systemRole: "asc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        systemRole: true,
        status: true,
        twoFactorEnabled: true,
        lastLoginAt: true,
        agency: { select: { name: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.count({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        systemRole: { in: ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"] },
        twoFactorEnabled: false,
      },
    }),
  ]);

  const rows: Row[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    systemRole: u.systemRole,
    status: u.status,
    agencyName: u.agency?.name ?? null,
    twoFactorEnabled: u.twoFactorEnabled,
    lastLoginAt: u.lastLoginAt,
  }));

  const columns: Column<Row>[] = [
    {
      key: "name",
      header: "User",
      cell: (row) => (
        <span className="block">
          {row.name}
          <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
            {row.email}
          </span>
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      cell: (row) => <Badge variant="secondary">{humanizeEnum(row.systemRole)}</Badge>,
    },
    {
      key: "agency",
      header: "Agency",
      cell: (row) => (
        <span className="text-muted-foreground">{row.agencyName ?? "—"}</span>
      ),
      hideOnMobile: true,
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "twofa",
      header: "2FA",
      cell: (row) => {
        const required = requires2FA(row.systemRole as never);
        if (!required && !row.twoFactorEnabled) {
          return <span className="text-xs text-muted-foreground">Optional</span>;
        }
        return (
          <BooleanBadge
            value={row.twoFactorEnabled}
            trueLabel="On"
            falseLabel="Required"
          />
        );
      },
      hideOnMobile: true,
    },
    {
      key: "lastLogin",
      header: "Last sign-in",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.lastLoginAt ? formatDate(row.lastLoginAt) : "Never"}
        </span>
      ),
      hideOnMobile: true,
    },
  ];

  return (
    <>
      <PageHeader
        title="Users & roles"
        description="Every account on the platform — KOBAEC staff, executive committee, agency owners and agency staff."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Users" }]}
      />

      {staffWithout2FA > 0 && (
        <Alert
          variant="warning"
          className="mb-5"
          title={`${staffWithout2FA} privileged ${staffWithout2FA === 1 ? "account has" : "accounts have"} no two-factor authentication`}
        >
          <span className="flex items-start gap-1.5">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Super admin, admin and executive accounts can read member records and take
            binding actions. Two-factor enrolment ships with the phase 2 security update;
            until then these accounts rest on password strength alone.
          </span>
        </Alert>
      )}

      <FilterBar>
        <SearchInput placeholder="Search by name or email…" className="w-full sm:max-w-sm" />
        <FilterSelect
          paramName="role"
          label="Role"
          allLabel="All roles"
          options={[
            { value: "SUPER_ADMIN", label: "Super admin" },
            { value: "ADMIN", label: "Admin" },
            { value: "EXECUTIVE", label: "Executive" },
            { value: "AGENCY_OWNER", label: "Agency owner" },
            { value: "AGENCY_STAFF", label: "Agency staff" },
          ]}
        />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "ACTIVE", label: "Active" },
            { value: "PENDING_VERIFICATION", label: "Pending verification" },
            { value: "SUSPENDED", label: "Suspended" },
            { value: "DISABLED", label: "Disabled" },
          ]}
        />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        rowHref={(row) => `/admin/users/${row.id}`}
        emptyTitle="No users match those filters"
      />

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        baseUrl="/admin/users"
        searchParams={params}
      />
    </>
  );
}
