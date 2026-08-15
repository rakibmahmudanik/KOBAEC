import type { Metadata } from "next";
import Link from "next/link";
import { Plane, Pin, Eye } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { listVisaArticles, visaCategoryCounts } from "@/actions/visa";
import { VISA_CATEGORIES } from "@/lib/visa-categories";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterBar } from "@/components/shared/filter-bar";
import { formatDate, relativeTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Visa knowledge centre" };
export const dynamic = "force-dynamic";

export default async function PortalVisaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  await requireAuth();
  const params = await searchParams;

  const [articles, counts] = await Promise.all([
    listVisaArticles(params),
    visaCategoryCounts(),
  ]);

  const active = VISA_CATEGORIES.find((c) => c.value === params.category);

  return (
    <>
      <PageHeader
        title="Visa knowledge centre"
        description="Reference material on Korean student visas, embassy procedure and immigration, maintained by the KOBAEC secretariat."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Visa knowledge" }]}
      />

      <Alert variant="info" className="mb-6" title="Guidance, not a guarantee">
        These articles record procedure as KOBAEC understands it at the time of writing.
        Embassy and immigration requirements change without notice. Never represent any
        visa outcome to a student as certain — doing so breaches the Advertisement Policy.
      </Alert>

      {/* Category grid doubles as the filter. */}
      <div className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {VISA_CATEGORIES.map((category) => {
          const isActive = params.category === category.value;
          const count = counts.get(category.value) ?? 0;

          return (
            <Link
              key={category.value}
              href={isActive ? "/portal/visa" : `/portal/visa?category=${category.value}`}
              className="block"
            >
              <Card
                className={
                  isActive
                    ? "border-primary transition-colors"
                    : "transition-colors hover:bg-accent"
                }
              >
                <CardContent className="p-3.5">
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">
                    {category.label}
                    <Badge variant={count > 0 ? "neutral" : "outline"}>{count}</Badge>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{category.blurb}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <FilterBar>
        <SearchInput
          placeholder="Search the knowledge centre…"
          className="w-full sm:max-w-sm"
        />
      </FilterBar>

      {active && (
        <p className="mb-4 text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{active.label}</span> —{" "}
          {active.blurb.toLowerCase()}
        </p>
      )}

      {articles.length === 0 ? (
        <EmptyState
          icon={Plane}
          title="No articles here yet"
          description="The secretariat publishes reference material as procedures are confirmed. If something is missing, message KOBAEC."
        />
      ) : (
        <ul className="space-y-3">
          {articles.map((article) => (
            <li key={article.id}>
              <Link href={`/portal/visa/${article.slug}`} className="group block">
                <Card className="transition-shadow group-hover:shadow-md">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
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

                    <h2 className="mt-2 font-semibold leading-snug group-hover:text-primary">
                      {article.title}
                    </h2>

                    {article.summary && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {article.summary}
                      </p>
                    )}

                    <p className="mt-2 flex flex-wrap items-center gap-x-3 border-t border-border pt-2 text-xs text-muted-foreground">
                      <span>Published {formatDate(article.publishedAt)}</span>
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
