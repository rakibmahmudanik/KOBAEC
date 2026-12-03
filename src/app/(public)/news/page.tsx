import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { humanizeEnum } from "@/lib/utils";
import {
  Container,
  PageHeader,
  EmptyState,
  StatusBadge,
  formatDate,
  buttonClass,
} from "@/components/kit";
import { FilterSelect, FilterBar, SearchInput } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/data-table";

export const metadata: Metadata = {
  title: "News & announcements",
  description:
    "Official KOBAEC news, embassy and immigration updates, policy changes and association notices.",
};

export const revalidate = 300;

const PAGE_SIZE = 10;

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const baseWhere: Prisma.AnnouncementWhereInput = {
    deletedAt: null,
    isPublic: true,
    publishedAt: { not: null, lte: new Date() },
  };

  const where: Prisma.AnnouncementWhereInput = {
    ...baseWhere,
    ...(params.category
      ? { category: params.category as Prisma.EnumAnnouncementCategoryFilter["equals"] }
      : {}),
    ...(params.q
      ? {
          OR: [
            { title: { contains: params.q, mode: "insensitive" } },
            { summary: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [totalPublic, items, filteredTotal, categoryRows] = await Promise.all([
    prisma.announcement.count({ where: baseWhere }),
    prisma.announcement.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        priority: true,
        category: true,
        publishedAt: true,
        isPinned: true,
      },
    }),
    prisma.announcement.count({ where }),
    prisma.announcement.groupBy({
      by: ["category"],
      where: baseWhere,
      _count: true,
    }),
  ]);

  const activeCategories = categoryRows
    .filter((row) => row._count > 0)
    .map((row) => ({ value: row.category, label: humanizeEnum(row.category) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <Container className="py-12 md:py-16">
      <PageHeader
        title="Announcements and notices"
        description="Official KOBAEC communications, including embassy and immigration updates affecting member agencies and students."
      />

      <div className="mt-8">
        {totalPublic === 0 ? (
          <EmptyState
            title="No announcements published yet"
            description="Public notices published by KOBAEC appear here."
          />
        ) : (
          <>
            <FilterBar>
              <SearchInput placeholder="Search announcements…" className="w-full sm:max-w-sm" />
              {activeCategories.length > 0 && (
                <FilterSelect
                  paramName="category"
                  label="Category"
                  allLabel="All categories"
                  options={activeCategories}
                />
              )}
            </FilterBar>

            {items.length === 0 ? (
              <EmptyState
                title="No announcements match those filters"
                description="Try clearing the search or selecting another category."
                action={
                  <Link href="/news" className={buttonClass({ variant: "secondary", size: "sm" })}>
                    Clear filters
                  </Link>
                }
              />
            ) : (
              <>
                <ul className="divide-y rounded-card border bg-card">
                  {items.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={`/news/${item.slug}`}
                        className="block px-4 py-4 transition-colors duration-[120ms] hover:bg-accent md:px-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={item.priority} />
                            <span className="text-caption text-muted-foreground">
                              {humanizeEnum(item.category)}
                            </span>
                            {item.isPinned && (
                              <span className="text-caption font-medium text-primary">
                                · Pinned
                              </span>
                            )}
                          </div>
                          {item.publishedAt && (
                            <time
                              dateTime={item.publishedAt.toISOString()}
                              className="text-caption text-muted-foreground"
                            >
                              {formatDate(item.publishedAt)}
                            </time>
                          )}
                        </div>

                        <h2 className="mt-2 text-h3 font-semibold">{item.title}</h2>
                        {item.summary && (
                          <p className="mt-1 max-w-reading text-small text-muted-foreground">
                            {item.summary}
                          </p>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>

                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={filteredTotal}
                  baseUrl="/news"
                  searchParams={params}
                />
              </>
            )}
          </>
        )}
      </div>
    </Container>
  );
}
