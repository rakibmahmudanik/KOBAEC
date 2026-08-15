import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Pin, Lock, Plus, Eye } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/data-table";
import { relativeTime, initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Discussions" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function DiscussionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const user = await requireAuth();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.DiscussionWhereInput = {
    deletedAt: null,
    ...(params.category ? { category: { slug: params.category } } : {}),
    ...(params.q
      ? {
          OR: [
            { title: { contains: params.q, mode: "insensitive" } },
            { body: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [categories, discussions, total] = await Promise.all([
    prisma.discussionCategory.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        _count: { select: { discussions: { where: { deletedAt: null } } } },
      },
    }),
    prisma.discussion.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { lastReplyAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        title: true,
        body: true,
        isPinned: true,
        isLocked: true,
        viewCount: true,
        replyCount: true,
        lastReplyAt: true,
        createdAt: true,
        category: { select: { name: true, slug: true } },
        author: {
          select: { name: true, agency: { select: { name: true } } },
        },
      },
    }),
    prisma.discussion.count({ where }),
  ]);

  return (
    <>
      <PageHeader
        title="Member discussions"
        description="The internal forum for visa, immigration, university and operational topics. Visible to member agencies and KOBAEC staff only."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Discussions" }]}
        actions={
          user.permissions.has("discussions.post") ? (
            <Button asChild>
              <Link href="/portal/discussions/new">
                <Plus className="size-4" />
                New discussion
              </Link>
            </Button>
          ) : undefined
        }
      />

      {/* Category strip doubles as the filter control. */}
      <div className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((category) => {
          const active = params.category === category.slug;
          return (
            <Link
              key={category.id}
              href={active ? "/portal/discussions" : `/portal/discussions?category=${category.slug}`}
              className="block"
            >
              <Card
                className={
                  active
                    ? "border-primary transition-colors"
                    : "transition-colors hover:bg-accent"
                }
              >
                <CardContent className="p-3">
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">
                    {category.name}
                    <Badge variant="neutral">{category._count.discussions}</Badge>
                  </p>
                  {category.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {category.description}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <FilterBar>
        <SearchInput placeholder="Search discussions…" className="w-full sm:max-w-sm" />
        <FilterSelect
          paramName="category"
          label="Category"
          allLabel="All categories"
          options={categories.map((c) => ({ value: c.slug, label: c.name }))}
        />
      </FilterBar>

      {discussions.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title="No discussions yet"
          description="Start the first one — visa procedure changes, university requirements and embassy updates are the topics members find most useful."
          action={
            user.permissions.has("discussions.post") ? (
              <Button asChild size="sm">
                <Link href="/portal/discussions/new">New discussion</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="space-y-2">
            {discussions.map((discussion) => (
              <li key={discussion.id}>
                <Link href={`/portal/discussions/${discussion.slug}`} className="group block">
                  <Card className="transition-shadow group-hover:shadow-md">
                    <CardContent className="flex gap-3 p-4">
                      <Avatar className="mt-0.5 size-9 shrink-0">
                        <AvatarFallback>{initials(discussion.author.name)}</AvatarFallback>
                      </Avatar>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {discussion.isPinned && (
                            <Badge variant="secondary">
                              <Pin className="size-3" aria-hidden="true" />
                              Pinned
                            </Badge>
                          )}
                          {discussion.isLocked && (
                            <Badge variant="neutral">
                              <Lock className="size-3" aria-hidden="true" />
                              Locked
                            </Badge>
                          )}
                          <Badge variant="outline">{discussion.category.name}</Badge>
                        </div>

                        <h2 className="mt-1.5 font-medium leading-snug group-hover:text-primary">
                          {discussion.title}
                        </h2>

                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {discussion.body}
                        </p>

                        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>
                            {discussion.author.agency?.name ?? discussion.author.name}
                          </span>
                          <span>· {relativeTime(discussion.createdAt)}</span>
                          <span className="flex items-center gap-1">
                            <MessageCircle className="size-3" aria-hidden="true" />
                            {discussion.replyCount}
                          </span>
                          <span className="flex items-center gap-1">
                            <Eye className="size-3" aria-hidden="true" />
                            {discussion.viewCount}
                          </span>
                          {discussion.replyCount > 0 && (
                            <span>· last reply {relativeTime(discussion.lastReplyAt)}</span>
                          )}
                        </p>
                      </div>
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
            baseUrl="/portal/discussions"
            searchParams={params}
          />
        </>
      )}
    </>
  );
}
