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
import { formatDate, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Membership applications" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type Row = {
  id: string;
  referenceNumber: string;
  agencyName: string;
  city: string;
  email: string;
  status: string;
  submittedAt: Date | null;
  documentCount: number;
};

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requirePermission("applications.view");

  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.MembershipApplicationWhereInput = {
    deletedAt: null,
    ...(params.status
      ? { status: params.status as Prisma.EnumApplicationStatusFilter["equals"] }
      : { status: { not: "DRAFT" } }),
    ...(params.q
      ? {
          OR: [
            { agencyName: { contains: params.q, mode: "insensitive" } },
            { referenceNumber: { contains: params.q, mode: "insensitive" } },
            { email: { contains: params.q, mode: "insensitive" } },
            { ownerName: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [applications, total, statusCounts] = await Promise.all([
    prisma.membershipApplication.findMany({
      where,
      orderBy: [{ submittedAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        referenceNumber: true,
        agencyName: true,
        city: true,
        email: true,
        status: true,
        submittedAt: true,
        _count: { select: { documents: true } },
      },
    }),
    prisma.membershipApplication.count({ where }),
    prisma.membershipApplication.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: true,
    }),
  ]);

  const rows: Row[] = applications.map((a) => ({
    id: a.id,
    referenceNumber: a.referenceNumber,
    agencyName: a.agencyName,
    city: a.city,
    email: a.email,
    status: a.status,
    submittedAt: a.submittedAt,
    documentCount: a._count.documents,
  }));

  const columns: Column<Row>[] = [
    {
      key: "agencyName",
      header: "Agency",
      cell: (row) => (
        <span className="block">
          {row.agencyName}
          <span className="mt-0.5 block font-mono text-xs font-normal text-muted-foreground">
            {row.referenceNumber}
          </span>
        </span>
      ),
    },
    {
      key: "city",
      header: "City",
      cell: (row) => row.city,
      hideOnMobile: true,
    },
    {
      key: "email",
      header: "Contact",
      cell: (row) => <span className="text-muted-foreground">{row.email}</span>,
      hideOnMobile: true,
    },
    {
      key: "documents",
      header: "Docs",
      cell: (row) => (
        <span className="tabular-nums text-muted-foreground">{row.documentCount}</span>
      ),
      hideOnMobile: true,
    },
    {
      key: "submitted",
      header: "Submitted",
      cell: (row) => (
        <span className="text-muted-foreground" title={formatDate(row.submittedAt)}>
          {relativeTime(row.submittedAt)}
        </span>
      ),
      hideOnMobile: true,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "action",
      header: "",
      cell: (row) => (
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/applications/${row.id}`}>Review</Link>
        </Button>
      ),
      className: "text-right",
    },
  ];

  const pending = statusCounts
    .filter((s) =>
      ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "INTERVIEW_REQUIRED", "EXECUTIVE_REVIEW"].includes(
        s.status,
      ),
    )
    .reduce((sum, s) => sum + s._count, 0);

  return (
    <>
      <PageHeader
        title="Membership applications"
        description={
          pending > 0
            ? `${pending} ${pending === 1 ? "application is" : "applications are"} awaiting a decision.`
            : "No applications are currently awaiting a decision."
        }
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Applications" }]}
      />

      <FilterBar>
        <SearchInput
          placeholder="Search by agency, reference or email…"
          className="w-full sm:max-w-sm"
        />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "SUBMITTED", label: "Submitted" },
            { value: "UNDER_REVIEW", label: "Under review" },
            { value: "DOCUMENTS_REQUIRED", label: "Documents required" },
            { value: "INTERVIEW_REQUIRED", label: "Interview required" },
            { value: "EXECUTIVE_REVIEW", label: "Executive review" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
          ]}
        />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        rowHref={(row) => `/admin/applications/${row.id}`}
        emptyTitle="No applications match those filters"
        emptyDescription="Applications submitted through the public website appear here for review."
      />

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        baseUrl="/admin/applications"
        searchParams={params}
      />
    </>
  );
}
