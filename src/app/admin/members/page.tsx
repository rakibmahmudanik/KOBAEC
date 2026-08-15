import type { Metadata } from "next";
import Link from "next/link";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Pagination, type Column } from "@/components/shared/data-table";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDate, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Member agencies" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

type Row = {
  id: string;
  name: string;
  membershipId: string | null;
  city: string;
  ownerName: string;
  status: string;
  standingStatus: string;
  expiryDate: Date | null;
};

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    city?: string;
    standing?: string;
    renewal?: string;
    page?: string;
  }>;
}) {
  await requirePermission("members.view");

  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const where: Prisma.AgencyWhereInput = {
    deletedAt: null,
    ...(params.status
      ? { status: params.status as Prisma.EnumAgencyStatusFilter["equals"] }
      : {}),
    ...(params.standing
      ? { standingStatus: params.standing as Prisma.EnumStandingStatusFilter["equals"] }
      : {}),
    ...(params.city ? { city: params.city } : {}),
    ...(params.renewal === "due"
      ? {
          memberships: {
            some: {
              deletedAt: null,
              status: { in: ["ACTIVE", "RENEWAL_DUE"] },
              expiryDate: { gte: new Date(), lte: in30Days },
            },
          },
        }
      : {}),
    ...(params.q
      ? {
          OR: [
            { name: { contains: params.q, mode: "insensitive" } },
            { membershipId: { contains: params.q, mode: "insensitive" } },
            { ownerName: { contains: params.q, mode: "insensitive" } },
            { email: { contains: params.q, mode: "insensitive" } },
            { city: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [agencies, total, cityRows] = await Promise.all([
    prisma.agency.findMany({
      where,
      orderBy: [{ status: "asc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        membershipId: true,
        city: true,
        ownerName: true,
        status: true,
        standingStatus: true,
        memberships: {
          where: { deletedAt: null },
          orderBy: { expiryDate: "desc" },
          take: 1,
          select: { expiryDate: true },
        },
      },
    }),
    prisma.agency.count({ where }),
    prisma.agency.findMany({
      where: { deletedAt: null },
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    }),
  ]);

  const rows: Row[] = agencies.map((a) => ({
    id: a.id,
    name: a.name,
    membershipId: a.membershipId,
    city: a.city,
    ownerName: a.ownerName,
    status: a.status,
    standingStatus: a.standingStatus,
    expiryDate: a.memberships[0]?.expiryDate ?? null,
  }));

  const columns: Column<Row>[] = [
    {
      key: "name",
      header: "Agency",
      cell: (row) => (
        <span className="block">
          {row.name}
          <span className="mt-0.5 block font-mono text-xs font-normal text-muted-foreground">
            {row.membershipId ?? "—"}
          </span>
        </span>
      ),
    },
    { key: "city", header: "City", cell: (row) => row.city, hideOnMobile: true },
    {
      key: "owner",
      header: "Owner",
      cell: (row) => <span className="text-muted-foreground">{row.ownerName}</span>,
      hideOnMobile: true,
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "standing",
      header: "Standing",
      cell: (row) => <StatusBadge status={row.standingStatus} showIcon={false} />,
      hideOnMobile: true,
    },
    {
      key: "expiry",
      header: "Expires",
      cell: (row) => {
        const days = daysUntil(row.expiryDate);
        return (
          <span
            className={
              days !== null && days <= 30
                ? "text-amber-600 dark:text-amber-400"
                : "text-muted-foreground"
            }
          >
            {formatDate(row.expiryDate, { day: "numeric", month: "short", year: "numeric" })}
          </span>
        );
      },
      hideOnMobile: true,
    },
    {
      key: "action",
      header: "",
      cell: (row) => (
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/members/${row.id}`}>Open</Link>
        </Button>
      ),
      className: "text-right",
    },
  ];

  return (
    <>
      <PageHeader
        title="Member agencies"
        description={`${total} ${total === 1 ? "agency" : "agencies"} matching the current filters.`}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Members" }]}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/applications">Review applications</Link>
          </Button>
        }
      />

      <FilterBar>
        <SearchInput
          placeholder="Search by name, membership ID, owner or email…"
          className="w-full sm:max-w-sm"
        />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "ACTIVE", label: "Active" },
            { value: "SUSPENDED", label: "Suspended" },
            { value: "TERMINATED", label: "Terminated" },
            { value: "EXPIRED", label: "Expired" },
            { value: "PENDING", label: "Pending" },
          ]}
        />
        <FilterSelect
          paramName="standing"
          label="Standing"
          allLabel="All standings"
          options={[
            { value: "GOOD_STANDING", label: "Good standing" },
            { value: "ATTENTION_REQUIRED", label: "Attention required" },
            { value: "UNDER_REVIEW", label: "Under review" },
            { value: "SUSPENDED", label: "Suspended" },
          ]}
        />
        <FilterSelect
          paramName="city"
          label="City"
          allLabel="All cities"
          options={cityRows.map((c) => ({ value: c.city, label: c.city }))}
        />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        rowHref={(row) => `/admin/members/${row.id}`}
        emptyTitle="No member agencies match those filters"
        emptyDescription="Approved applications become member agencies and appear here."
        emptyAction={
          <Button asChild size="sm">
            <Link href="/admin/applications">Review applications</Link>
          </Button>
        }
      />

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        baseUrl="/admin/members"
        searchParams={params}
      />
    </>
  );
}
