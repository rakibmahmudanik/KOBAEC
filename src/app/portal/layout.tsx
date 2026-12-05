import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

import { getCurrentUser } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PORTAL_NAV, filterNav } from "@/lib/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Alert } from "@/components/ui/misc";
import { countPendingPolicies } from "@/lib/queries/portal";
import { totalUnreadMessages } from "@/actions/messages";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/portal");

  // KOBAEC staff have their own workspace.
  if (isStaffRole(user.systemRole)) redirect("/admin");

  // An agency account with no agency is a data fault, not a normal state.
  if (!user.agencyId || !user.agency) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <Alert variant="destructive" title="Account not linked to an agency">
          This account is not associated with a member agency. Contact the KOBAEC
          secretariat so they can correct it.
        </Alert>
      </div>
    );
  }

  const [notifications, unreadCount, pendingPolicies, unreadMessages] = await Promise.all([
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
    countPendingPolicies(user.agencyId),
    totalUnreadMessages(user.id),
  ]);

  const suspended = user.agency.status === "SUSPENDED";
  const terminated = user.agency.status === "TERMINATED";

  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <Sidebar
        sections={filterNav(PORTAL_NAV, user.permissions as Set<string>)}
        subtitle="Member portal"
        badges={{ pendingPolicies, unreadMessages }}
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
          settingsHref="/portal/agency"
        >
          <p className="truncate text-sm font-medium">{user.agency.name}</p>
        </Topbar>

        <main className="flex-1 p-4 lg:p-6">
          {/* Restricted status is stated on every page, not just the dashboard. */}
          {terminated && (
            <Alert variant="destructive" className="mb-5" title="Membership terminated">
              This agency&apos;s KOBAEC membership has been terminated. Portal access is
              limited to records and appeal correspondence.
            </Alert>
          )}
          {suspended && (
            <Alert variant="destructive" className="mb-5" title="Membership suspended">
              This agency is currently suspended. Some portal features are unavailable and
              the public directory shows the suspension. Contact the secretariat.
            </Alert>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
