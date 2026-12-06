import Link from "next/link";
import { unstable_cache } from "next/cache";
import { Megaphone, Pin } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SectionHeading } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect, FilterBar, SearchInput } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/data-table";
import { AosInit } from "@/components/motion/aos-init";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "News & announcements",
  description:
    "Official KOBAEC news, embassy and immigration updates, policy changes and association notices.",
  path: "/news",
});

export const revalidate = 300;

const PAGE_SIZE = 10;

const getDefaultNewsPage = unstable_cache(
  async () => {
    const where: Prisma.AnnouncementWhereInput = {
      deletedAt: null,
      isPublic: true,
      publishedAt: { not: null, lte: new Date() },
    };

    const [items, total] = await Promise.all([
      prisma.announcement.findMany({
        where,
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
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
    ]);

    return { items, total };
  },
  ["public-news-page-1"],
  { revalidate: 300, tags: ["announcements"] },
);

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const hasFilter = Boolean(params.q || params.category);

  const where: Prisma.AnnouncementWhereInput = {
    deletedAt: null,
    isPublic: true,
    publishedAt: { not: null, lte: new Date() },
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

  const { items, total } =
    !hasFilter && page === 1
      ? await getDefaultNewsPage()
      : await Promise.all([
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
        ]).then(([rows, count]) => ({ items: rows, total: count }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <AosInit />
      <SectionHeading
        eyebrow="News"
        title="Announcements and notices"
        description="Official KOBAEC communications, including embassy and immigration updates that affect member agencies and their students."
      />

      <FilterBar>
        <SearchInput placeholder="Search announcements…" />
        <FilterSelect
          paramName="category"
          label="Category"
          allLabel="All categories"
          options={[
            { value: "EMBASSY", label: "Embassy" },
            { value: "IMMIGRATION", label: "Immigration" },
            { value: "UNIVERSITY", label: "University" },
            { value: "VISA", label: "Visa" },
            { value: "ORGANIZATION", label: "Organisation" },
            { value: "POLICY", label: "Policy" },
            { value: "MEMBERSHIP", label: "Membership" },
          ]}
        />
      </FilterBar>

      {items.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements found"
          description="Public notices published by KOBAEC appear here."
        />
      ) : (
        <>
          <ul data-aos="fade" className="space-y-4">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={`/news/${item.slug}`} prefetch={false} className="group block">
                  <Card className="transition-[box-shadow,border-color] group-hover:border-foreground/20 group-hover:shadow-ds-lift">
                    <CardContent className="p-6">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.isPinned && (
                          <Badge variant="secondary">
                            <Pin className="size-3" aria-hidden="true" />
                            Pinned
                          </Badge>
                        )}
                        <StatusBadge status={item.priority} />
                        <Badge variant="outline">{humanizeEnum(item.category)}</Badge>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDate(item.publishedAt)}
                        </span>
                      </div>

                      <h2 className="mt-3 text-lg font-semibold leading-snug group-hover:text-primary">
                        {item.title}
                      </h2>

                      {item.summary && (
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            baseUrl="/news"
            searchParams={params}
          />
        </>
      )}
    </div>
  );
}
