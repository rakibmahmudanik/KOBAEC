import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

import { getCurrentUser } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ADMIN_NAV, filterNav } from "@/lib/navigation";
import { totalUnreadMessages } from "@/actions/messages";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { GlobalSearch } from "@/components/layout/global-search";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin");

  // Members who land on an admin URL go to their own portal rather than an
  // error — this is a wrong-door case, not an attack.
  if (!isStaffRole(user.systemRole)) redirect("/portal");

  const [
    notifications,
    unreadCount,
    pendingApplications,
    openComplaints,
    pendingRenewals,
    unreadMessages,
    openAppeals,
  ] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          title: true,
          body: true,
          actionUrl: true,
          createdAt: true,
          readAt: true,
        },
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
      prisma.membershipApplication.count({
        where: {
          deletedAt: null,
          status: {
            in: ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "INTERVIEW_REQUIRED", "EXECUTIVE_REVIEW"],
          },
        },
      }),
      prisma.complaint.count({
        where: {
          deletedAt: null,
          status: { notIn: ["RESOLVED", "CLOSED", "DISMISSED"] },
        },
      }),
      prisma.membership.count({
        where: { deletedAt: null, status: "RENEWAL_PENDING" },
      }),
      totalUnreadMessages(user.id),
      prisma.appeal.count({
        where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "HEARING_SCHEDULED"] } },
      }),
    ]);

  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <Sidebar
        sections={filterNav(ADMIN_NAV, user.permissions as Set<string>)}
        subtitle="Administration"
        badges={{
          pendingApplications,
          openComplaints,
          pendingRenewals,
          unreadMessages,
          openAppeals,
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={{
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
            systemRole: user.systemRole,
          }}
          notifications={notifications}
          unreadCount={unreadCount}
          settingsHref="/admin/settings"
        >
          <GlobalSearch />
        </Topbar>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
