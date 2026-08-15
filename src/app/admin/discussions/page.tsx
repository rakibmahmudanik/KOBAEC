import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Pin, Lock, Eye, ExternalLink } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { StatsCard } from "@/components/shared/stats-card";
import { relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Discussions" };
export const dynamic = "force-dynamic";

export default async function AdminDiscussionsPage() {
  const user = await requirePermission("discussions.post");
  const canModerate = user.permissions.has("discussions.moderate");

  const [categories, discussions, totals] = await Promise.all([
    prisma.discussionCategory.findMany({
      orderBy: { displayOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
        _count: { select: { discussions: { where: { deletedAt: null } } } },
      },
    }),
    prisma.discussion.findMany({
      where: { deletedAt: null },
      orderBy: [{ isPinned: "desc" }, { lastReplyAt: "desc" }],
      take: 40,
      select: {
        id: true,
        slug: true,
        title: true,
        isPinned: true,
        isLocked: true,
        viewCount: true,
        replyCount: true,
        lastReplyAt: true,
        createdAt: true,
        category: { select: { name: true } },
        author: { select: { name: true, agency: { select: { name: true } } } },
      },
    }),
    Promise.all([
      prisma.discussion.count({ where: { deletedAt: null } }),
      prisma.discussionComment.count({ where: { deletedAt: null } }),
      prisma.discussion.count({ where: { deletedAt: { not: null } } }),
    ]),
  ]);

  const [totalDiscussions, totalComments, removedCount] = totals;

  return (
    <>
      <PageHeader
        title="Discussions"
        description="The member forum. Moderation actions are recorded in the audit log."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Discussions" }]}
        actions={
          <Button asChild variant="outline">
            <Link href="/portal/discussions" target="_blank">
              <ExternalLink className="size-4" />
              Open the forum
            </Link>
          </Button>
        }
      />

      {!canModerate && (
        <Alert variant="info" className="mb-5">
          You can read and post in the forum. Pinning, locking and removing content
          requires the discussions.moderate permission.
        </Alert>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard label="Discussions" value={totalDiscussions} icon={MessageCircle} />
        <StatsCard label="Replies" value={totalComments} icon={MessageCircle} />
        <StatsCard label="Categories" value={categories.length} icon={MessageCircle} />
        <StatsCard
          label="Removed"
          value={removedCount}
          icon={MessageCircle}
          tone={removedCount > 0 ? "warning" : "default"}
          hint="Soft-deleted, retained for review"
        />
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Categories
        </h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <Card key={category.id}>
              <CardContent className="flex items-center justify-between gap-2 p-3">
                <span className="min-w-0 truncate text-sm font-medium">
                  {category.name}
                </span>
                <Badge variant={category.isActive ? "neutral" : "warning"}>
                  {category._count.discussions}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Recent discussions
        </h2>

        {discussions.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            title="No discussions yet"
            description="Member posts appear here as they are created."
          />
        ) : (
          <Card>
            <CardContent className="p-2">
              <ul className="divide-y divide-border">
                {discussions.map((discussion) => (
                  <li key={discussion.id}>
                    <Link
                      href={`/portal/discussions/${discussion.slug}`}
                      className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-3 hover:bg-accent"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {discussion.isPinned && (
                            <Pin className="size-3 text-muted-foreground" aria-hidden="true" />
                          )}
                          {discussion.isLocked && (
                            <Lock className="size-3 text-muted-foreground" aria-hidden="true" />
                          )}
                          <span className="text-sm font-medium">{discussion.title}</span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {discussion.category.name} ·{" "}
                          {discussion.author.agency?.name ?? discussion.author.name} ·{" "}
                          {relativeTime(discussion.createdAt)}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <MessageCircle className="size-3" aria-hidden="true" />
                          {discussion.replyCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="size-3" aria-hidden="true" />
                          {discussion.viewCount}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <p className="mt-3 text-xs text-muted-foreground">
          Moderation controls (pin, lock, remove) appear on each discussion page.
        </p>
      </section>
    </>
  );
}
