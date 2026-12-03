import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  Container,
  PageHeader,
  Card,
  EmptyState,
  StatusBadge,
  buttonClass,
} from "@/components/kit";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/data-table";

export const metadata: Metadata = {
  title: "Member agencies",
  description:
    "The official directory of KOBAEC member education consultancy agencies. Search by name, membership ID or city, and confirm current membership status.",
};

export const revalidate = 120;

const PAGE_SIZE = 25;

export default async function MembersDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    city?: string;
    status?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  // Only publicly-listed agencies are ever exposed here, and terminated
  // memberships are excluded entirely — they are not listed members.
  const baseWhere: Prisma.AgencyWhereInput = {
    deletedAt: null,
    isPubliclyListed: true,
    membershipId: { not: null },
    status: { in: ["ACTIVE", "SUSPENDED", "EXPIRED"] },
  };

  const where: Prisma.AgencyWhereInput = {
    ...baseWhere,
    ...(params.status
      ? { status: params.status as Prisma.EnumAgencyStatusFilter["equals"] }
      : {}),
    ...(params.city ? { city: params.city } : {}),
    ...(params.q
      ? {
          OR: [
            { name: { contains: params.q, mode: "insensitive" } },
            { membershipId: { contains: params.q, mode: "insensitive" } },
            { city: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [totalListed, agencies, filteredTotal, cityRows] = await Promise.all([
    prisma.agency.count({ where: baseWhere }),
    prisma.agency.findMany({
      where,
      orderBy: [{ status: "asc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        name: true,
        city: true,
        membershipId: true,
        status: true,
        standingStatus: true,
      },
    }),
    prisma.agency.count({ where }),
    prisma.agency.findMany({
      where: baseWhere,
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    }),
  ]);

  return (
    <Container className="py-12 md:py-16">
      <PageHeader
        title="KOBAEC member agencies"
        description="Agencies listed here have been reviewed and admitted by KOBAEC. Status reflects the live membership record."
      />

      {totalListed === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No agencies are listed yet."
            description="You can still confirm any agency's membership ID directly using the verification tool."
            action={
              <Link href="/verify" className={buttonClass({ variant: "primary", size: "sm" })}>
                Verify a membership ID
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8">
          <FilterBar>
            <SearchInput
              placeholder="Search by name, membership ID or city…"
              className="w-full sm:max-w-sm"
            />
            <FilterSelect
              paramName="city"
              label="City"
              allLabel="All cities"
              options={cityRows.map((c) => ({ value: c.city, label: c.city }))}
            />
            <FilterSelect
              paramName="status"
              label="Status"
              allLabel="All statuses"
              options={[
                { value: "ACTIVE", label: "Active" },
                { value: "SUSPENDED", label: "Suspended" },
                { value: "EXPIRED", label: "Expired" },
              ]}
            />
          </FilterBar>

          {agencies.length === 0 ? (
            <EmptyState
              title="No agencies match."
              description="Try a different search term, or clear the active filters to view all listed members."
              action={
                <Link href="/members" className={buttonClass({ variant: "secondary", size: "sm" })}>
                  Clear filters
                </Link>
              }
            />
          ) : (
            <>
              <p className="mb-3 text-small text-muted-foreground">
                {filteredTotal} {filteredTotal === 1 ? "agency" : "agencies"} listed
              </p>

              <ul className="divide-y rounded-card border bg-card">
                {agencies.map((agency) => (
                  <li key={agency.id}>
                    <Link
                      href={`/members/${agency.slug}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors duration-[120ms] hover:bg-accent md:px-5"
                    >
                      <div className="min-w-0">
                        <p className="text-body font-medium">{agency.name}</p>
                        <p className="text-small text-muted-foreground">
                          <span className="font-mono">{agency.membershipId}</span> · {agency.city}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={agency.status} />
                        {agency.status === "ACTIVE" && agency.standingStatus !== "GOOD_STANDING" && (
                          <StatusBadge status={agency.standingStatus} />
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={filteredTotal}
                baseUrl="/members"
                searchParams={params}
              />
            </>
          )}
        </div>
      )}

      <Card className="mt-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-h3 font-semibold">Checking a specific agency?</p>
          <p className="mt-1 text-small text-muted-foreground">
            Verification confirms live membership status by ID alone, including agencies that opted out of public directory listing.
          </p>
        </div>
        <Link href="/verify" className={buttonClass({ variant: "secondary", className: "shrink-0" })}>
          Verify a membership ID
        </Link>
      </Card>
    </Container>
  );
}
