import Link from "next/link";
import { Building2, MapPin, ShieldCheck } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { ButtonLink } from "@/components/ds";
import { StatusBadge } from "@/components/shared/status-badge";
import { SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/data-table";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "Member agencies",
  description:
    "Official directory of KOBAEC member education consultancy agencies. Search by name, membership ID or city, and confirm live membership status.",
  path: "/members",
});

export const revalidate = 120;

const PAGE_SIZE = 12;

export default async function MembersDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    city?: string;
    status?: string;
    type?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  // Only publicly-listed agencies are ever exposed here, and terminated
  // memberships are excluded entirely — they are not "members".
  const where: Prisma.AgencyWhereInput = {
    deletedAt: null,
    isPubliclyListed: true,
    membershipId: { not: null },
    status: params.status
      ? (params.status as Prisma.EnumAgencyStatusFilter["equals"])
      : { in: ["ACTIVE", "SUSPENDED", "EXPIRED"] },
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

  const [agencies, total, totalListed, cityRows] = await Promise.all([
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
        memberSince: true,
        website: true,
        memberships: {
          where: { deletedAt: null },
          orderBy: { expiryDate: "desc" },
          take: 1,
          select: { type: true, expiryDate: true },
        },
      },
    }),
    prisma.agency.count({ where }),
    prisma.agency.count({
      where: {
        deletedAt: null,
        isPubliclyListed: true,
        membershipId: { not: null },
        status: { in: ["ACTIVE", "SUSPENDED", "EXPIRED"] },
      },
    }),
    prisma.agency.findMany({
      where: { deletedAt: null, isPubliclyListed: true, membershipId: { not: null } },
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
      <SectionHeading
        eyebrow="Official directory"
        title="KOBAEC member agencies"
        description="Every agency listed here has been reviewed and approved by KOBAEC. Status is live — an agency suspended today shows as suspended today."
      />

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

      {totalListed === 0 ? (
        <EmptyState
          icon={Building2}
          title="No agencies are listed yet"
          description="Approved KOBAEC members appear here once their directory listing is published."
          action={
            <ButtonLink href="/verify" variant="secondary" size="sm">
              Verify a membership ID
            </ButtonLink>
          }
        />
      ) : agencies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No member agencies match those filters"
          description="Try a broader search, or clear the filters to see the full directory."
          action={
            <ButtonLink href="/members" variant="secondary" size="sm">
              Clear filters
            </ButtonLink>
          }
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {total} {total === 1 ? "agency" : "agencies"} listed
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {agencies.map((agency) => (
              <Link key={agency.id} href={`/members/${agency.slug}`} className="group min-w-0">
                <Card className="flex h-full flex-col transition-shadow group-hover:shadow-md">
                  <CardContent className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
                        <Building2 className="size-5" aria-hidden="true" />
                      </span>
                      <StatusBadge status={agency.status} />
                    </div>

                    <h2 className="mt-3 font-semibold leading-snug group-hover:text-primary">
                      {agency.name}
                    </h2>

                    <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {agency.city}
                    </p>

                    <div className="mt-4 flex-1" />

                    <dl className="space-y-2 border-t border-border pt-3 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">Membership ID</dt>
                        <dd className="font-mono font-medium">{agency.membershipId}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Good standing</dt>
                        <dd>
                          <StatusBadge
                            status={
                              agency.status === "ACTIVE"
                                ? agency.standingStatus
                                : "ATTENTION_REQUIRED"
                            }
                            showIcon={false}
                          />
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            baseUrl="/members"
            searchParams={params}
          />
        </>
      )}

      <Card className="mt-10 border-dashed">
        <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
          <ShieldCheck className="size-8 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-medium">Checking a specific agency?</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              The verification tool confirms membership status from the membership ID
              alone — faster than browsing, and it works for agencies that have opted out
              of public listing.
            </p>
          </div>
          <ButtonLink href="/verify" variant="secondary">
            Verify a membership ID
          </ButtonLink>
        </CardContent>
      </Card>
    </div>
  );
}
