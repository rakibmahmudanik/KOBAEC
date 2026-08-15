import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone, Pin, Eye } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  const user = await requirePermission("announcements.view");

  const [announcements, activeMembers] = await Promise.all([
    prisma.announcement.findMany({
      where: { deletedAt: null },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        priority: true,
        category: true,
        audienceScope: true,
        isPublic: true,
        isPinned: true,
        publishedAt: true,
        author: { select: { name: true } },
        _count: { select: { reads: true, targets: true } },
      },
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        systemRole: { in: ["AGENCY_OWNER", "AGENCY_STAFF"] },
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Notices published to member agencies, and optionally to the public news page."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Announcements" }]}
        actions={
          user.permissions.has("announcements.create") ? (
            <Button asChild>
              <Link href="/admin/announcements/new">New announcement</Link>
            </Button>
          ) : undefined
        }
      />

      {announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Publish a notice to reach member agencies by in-app notification and email."
          action={
            user.permissions.has("announcements.create") ? (
              <Button asChild size="sm">
                <Link href="/admin/announcements/new">New announcement</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => {
            const isDraft = !item.publishedAt;
            const readRate =
              activeMembers > 0
                ? Math.round((item._count.reads / activeMembers) * 100)
                : 0;

            return (
              <Card key={item.id}>
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isDraft ? (
                      <Badge variant="neutral">Draft</Badge>
                    ) : (
                      <Badge variant="success">Published</Badge>
                    )}
                    {item.isPinned && (
                      <Badge variant="secondary">
                        <Pin className="size-3" aria-hidden="true" />
                        Pinned
                      </Badge>
                    )}
                    <StatusBadge status={item.priority} />
                    <Badge variant="outline">{humanizeEnum(item.category)}</Badge>
                    <Badge variant="neutral">
                      {item.audienceScope === "SPECIFIC_AGENCIES"
                        ? `${item._count.targets} agencies`
                        : humanizeEnum(item.audienceScope)}
                    </Badge>
                    {item.isPublic && <Badge variant="info">Public</Badge>}

                    <span className="ml-auto text-xs text-muted-foreground">
                      {isDraft ? "Not published" : formatDate(item.publishedAt)}
                    </span>
                  </div>

                  <h2 className="mt-2.5 font-semibold">
                    <Link
                      href={`/admin/announcements/${item.slug}`}
                      className="hover:text-primary hover:underline"
                    >
                      {item.title}
                    </Link>
                  </h2>

                  {item.summary && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {item.summary}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>By {item.author?.name ?? "System"}</span>
                    {!isDraft && (
                      <span className="flex items-center gap-1.5">
                        <Eye className="size-3.5" aria-hidden="true" />
                        Read by {item._count.reads} of {activeMembers} member accounts (
                        {readRate}%)
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
