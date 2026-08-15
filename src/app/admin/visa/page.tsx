import type { Metadata } from "next";
import Link from "next/link";
import { Plane, Plus, Pin, Eye } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { listVisaArticles, visaCategoryCounts } from "@/actions/visa";
import { VISA_CATEGORIES } from "@/lib/visa-categories";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/shared/stats-card";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { formatDate, relativeTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Visa knowledge centre" };
export const dynamic = "force-dynamic";

export default async function AdminVisaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const user = await requirePermission("visa.view");
  const params = await searchParams;

  const [articles, counts, all] = await Promise.all([
    listVisaArticles(params, { includeDrafts: true }),
    visaCategoryCounts(true),
    listVisaArticles({}, { includeDrafts: true }),
  ]);

  const published = all.filter((a) => a.isPublished);
  const drafts = all.filter((a) => !a.isPublished);
  const totalViews = all.reduce((sum, a) => sum + a.viewCount, 0);

  return (
    <>
      <PageHeader
        title="Visa knowledge centre"
        description="Reference articles on Korean student visas, embassy procedure and immigration."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Visa knowledge" }]}
        actions={
          user.permissions.has("visa.manage") ? (
            <Button asChild>
              <Link href="/admin/visa/new">
                <Plus className="size-4" />
                New article
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard label="Published" value={published.length} icon={Plane} tone="success" />
        <StatsCard
          label="Drafts"
          value={drafts.length}
          icon={Plane}
          tone={drafts.length > 0 ? "warning" : "default"}
        />
        <StatsCard label="Categories covered" value={counts.size} icon={Plane} />
        <StatsCard label="Total views" value={totalViews} icon={Eye} />
      </div>

      {/* Coverage grid — an empty category is a gap worth seeing. */}
      <div className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {VISA_CATEGORIES.map((category) => {
          const count = counts.get(category.value) ?? 0;
          return (
            <Link key={category.value} href={`/admin/visa?category=${category.value}`}>
              <Card
                className={
                  count === 0
                    ? "border-dashed transition-colors hover:bg-accent"
                    : "transition-colors hover:bg-accent"
                }
              >
                <CardContent className="p-3">
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">
                    <span className="min-w-0 truncate">{category.label}</span>
                    <Badge variant={count === 0 ? "warning" : "neutral"}>{count}</Badge>
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <FilterBar>
        <SearchInput placeholder="Search articles…" className="w-full sm:max-w-sm" />
        <FilterSelect
          paramName="category"
          label="Category"
          allLabel="All categories"
          options={VISA_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
        />
      </FilterBar>

      {articles.length === 0 ? (
        <EmptyState
          icon={Plane}
          title="No articles match those filters"
          description="Publish reference material so members are working from one shared understanding of procedure."
          action={
            user.permissions.has("visa.manage") ? (
              <Button asChild size="sm">
                <Link href="/admin/visa/new">New article</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {articles.map((article) => (
            <li key={article.id}>
              <Link href={`/admin/visa/${article.slug}`} className="group block">
                <Card className="transition-shadow group-hover:shadow-md">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {article.isPublished ? (
                        <Badge variant="success">Published</Badge>
                      ) : (
                        <Badge variant="neutral">Draft</Badge>
                      )}
                      {article.isPinned && (
                        <Badge variant="secondary">
                          <Pin className="size-3" aria-hidden="true" />
                          Pinned
                        </Badge>
                      )}
                      <Badge variant="outline">{humanizeEnum(article.category)}</Badge>
                      <span className="ml-auto text-xs text-muted-foreground">
                        Updated {relativeTime(article.updatedAt)}
                      </span>
                    </div>

                    <h2 className="mt-2 font-semibold group-hover:text-primary">
                      {article.title}
                    </h2>

                    {article.summary && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {article.summary}
                      </p>
                    )}

                    <p className="mt-2 flex flex-wrap items-center gap-x-3 border-t border-border pt-2 text-xs text-muted-foreground">
                      {article.publishedAt && (
                        <span>Published {formatDate(article.publishedAt)}</span>
                      )}
                      {article.author && <span>· {article.author.name}</span>}
                      <span className="flex items-center gap-1">
                        · <Eye className="size-3" aria-hidden="true" />
                        {article.viewCount}
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
