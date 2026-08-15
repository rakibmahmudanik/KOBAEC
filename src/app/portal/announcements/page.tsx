import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone, Pin } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { getVisibleAnnouncements } from "@/lib/queries/portal";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

export default async function PortalAnnouncementsPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  const [announcements, reads] = await Promise.all([
    getVisibleAnnouncements(agencyId),
    prisma.announcementRead.findMany({
      where: { userId: user.id },
      select: { announcementId: true },
    }),
  ]);

  const readIds = new Set(reads.map((r) => r.announcementId));
  const unreadCount = announcements.filter((a) => !readIds.has(a.id)).length;

  return (
    <>
      <PageHeader
        title="Announcements"
        description={
          unreadCount > 0
            ? `${unreadCount} unread ${unreadCount === 1 ? "notice" : "notices"}.`
            : "All notices read."
        }
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Announcements" }]}
      />

      {announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements"
          description="Notices published by KOBAEC to your agency appear here."
        />
      ) : (
        <ul className="space-y-3">
          {announcements.map((item) => {
            const isUnread = !readIds.has(item.id);
            return (
              <li key={item.id}>
                <Link href={`/portal/announcements/${item.slug}`} className="group block">
                  <Card
                    className={
                      isUnread
                        ? "border-l-[3px] border-l-primary transition-shadow group-hover:shadow-md"
                        : "transition-shadow group-hover:shadow-md"
                    }
                  >
                    <CardContent className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {isUnread && <Badge variant="info">Unread</Badge>}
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

                      <h2
                        className={
                          isUnread
                            ? "mt-2.5 font-semibold leading-snug group-hover:text-primary"
                            : "mt-2.5 font-medium leading-snug group-hover:text-primary"
                        }
                      >
                        {item.title}
                      </h2>

                      {item.summary && (
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {item.summary}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
