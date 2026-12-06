import { unstable_cache } from "next/cache";
import { Building2, ShieldCheck } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { AgencyCard, ButtonLink, CardGrid } from "@/components/ds";
import { getStatusPresentation } from "@/components/shared/status-badge";
import { SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/data-table";
import { AosInit } from "@/components/motion/aos-init";
import { isPublicImageUrl } from "@/lib/public-media";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "Member agencies",
  description:
    "Official directory of KOBAEC member education consultancy agencies. Search by name, membership ID or city, and confirm live membership status.",
  path: "/members",
});

export const revalidate = 120;

const PAGE_SIZE = 12;

const getListedCities = unstable_cache(
  () =>
    prisma.agency.findMany({
      where: { deletedAt: null, isPubliclyListed: true, membershipId: { not: null } },
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    }),
  ["public-member-cities"],
  { revalidate: 120, tags: ["members"] },
);

const getDefaultMembersPage = unstable_cache(
  async () => {
    const where: Prisma.AgencyWhereInput = {
      deletedAt: null,
      isPubliclyListed: true,
      membershipId: { not: null },
      status: { in: ["ACTIVE", "SUSPENDED", "EXPIRED"] },
    };

    const [agencies, total] = await Promise.all([
      prisma.agency.findMany({
        where,
        orderBy: [{ status: "asc" }, { name: "asc" }],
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
          logoUrl: true,
        },
      }),
      prisma.agency.count({ where }),
    ]);

    return { agencies, total };
  },
  ["public-members-page-1"],
  { revalidate: 120, tags: ["members"] },
);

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

  const hasFilter = Boolean(params.status || params.city || params.q);

  const [listResult, totalListedCount, cityRows] = await Promise.all([
    !hasFilter && page === 1
      ? getDefaultMembersPage()
      : Promise.all([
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
              logoUrl: true,
            },
          }),
          prisma.agency.count({ where }),
        ]).then(([agencies, total]) => ({ agencies, total })),
    hasFilter
      ? prisma.agency.count({
          where: {
            deletedAt: null,
            isPubliclyListed: true,
            membershipId: { not: null },
            status: { in: ["ACTIVE", "SUSPENDED", "EXPIRED"] },
          },
        })
      : Promise.resolve<number | null>(null),
    getListedCities(),
  ]);

  const { agencies, total } = listResult;
  const totalListed = totalListedCount ?? total;

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <AosInit />
      <SectionHeading
        eyebrow="Official directory"
        title="KOBAEC member agencies"
        description="Every agency listed here has been reviewed and approved by KOBAEC. Status is live — an agency suspended today shows as suspended today."
      />

      <FilterBar>
        <SearchInput placeholder="Search by name, membership ID or city…" />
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
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-sm font-medium text-muted-foreground">
              {total} {total === 1 ? "agency" : "agencies"} listed
            </p>
          </div>

          <CardGrid min="18rem">
            {agencies.map((agency, i) => {
              const standingKey =
                agency.status === "ACTIVE"
                  ? agency.standingStatus
                  : "ATTENTION_REQUIRED";

              return (
                <div
                  key={agency.id}
                  data-aos="fade-up"
                  data-aos-delay={(i % 3) * 100}
                  className="h-full w-full"
                >
                  <AgencyCard
                    name={agency.name}
                    city={agency.city}
                    membershipId={agency.membershipId ?? "—"}
                    href={`/members/${agency.slug}`}
                    status={getStatusPresentation(agency.status)}
                    standing={getStatusPresentation(standingKey)}
                    verified={
                      agency.status === "ACTIVE" &&
                      agency.standingStatus === "GOOD_STANDING"
                    }
                    logoSrc={
                      isPublicImageUrl(agency.logoUrl) ? agency.logoUrl : undefined
                    }
                  />
                </div>
              );
            })}
          </CardGrid>

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            baseUrl="/members"
            searchParams={params}
          />
        </>
      )}

      <div className="mt-12 flex flex-col items-start gap-5 rounded-ds-card border border-border bg-card p-6 shadow-ds-card sm:flex-row sm:items-center">
        <span className="grid size-12 shrink-0 place-items-center rounded-ds-control border border-border bg-muted/60 text-primary">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </span>
        <div className="flex-1">
          <p className="font-semibold tracking-tight">Checking a specific agency?</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            The verification tool confirms membership status from the membership ID
            alone — faster than browsing, and it works for agencies that have opted out
            of public listing.
          </p>
        </div>
        <ButtonLink href="/verify" variant="secondary" icon="arrow">
          Verify a membership ID
        </ButtonLink>
      </div>
    </div>
  );
}
