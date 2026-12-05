import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { relativeTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireAuth();

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const home = isStaffRole(user.systemRole) ? "/admin" : "/portal";

  return (
    <div className="mx-auto max-w-3xl p-4 lg:p-8">
      <PageHeader
        title="Notifications"
        description="Everything KOBAEC has sent to your account."
        breadcrumbs={[{ label: "Dashboard", href: home }, { label: "Notifications" }]}
        actions={
          <form action="/api/notifications/read-all" method="post">
            <Button type="submit" variant="outline" size="sm">
              Mark all read
            </Button>
          </form>
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You are all caught up."
        />
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => (
            <li key={n.id}>
              <Link href={n.actionUrl ?? home} className="group block">
                <Card className={n.readAt ? "" : "border-l-[3px] border-l-primary"}>
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {humanizeEnum(n.type)}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {relativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium group-hover:text-primary">
                      {n.title}
                    </p>
                    {n.body && (
                      <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
