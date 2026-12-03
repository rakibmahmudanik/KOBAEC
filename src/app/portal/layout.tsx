import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PORTAL_NAV, filterNav, toPortalShellGroups } from "@/lib/navigation";
import { Notice, PortalShell } from "@/components/kit";
import { Topbar } from "@/components/layout/topbar";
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

  if (!user.agencyId || !user.agency) {
    return (
      <main id="main" className="mx-auto max-w-lg p-8">
        <Notice tone="danger" title="Account not linked to an agency">
          This account is not associated with a member agency. Contact the KOBAEC
          secretariat so they can correct it.
        </Notice>
      </main>
    );
  }

  const [notifications, unreadCount, pendingPolicies, unreadMessages] =
    await Promise.all([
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

  const groups = toPortalShellGroups(
    filterNav(PORTAL_NAV, user.permissions as Set<string>),
    { pendingPolicies, unreadMessages },
  );

  return (
    <PortalShell
      title="Member portal"
      groups={groups}
      header={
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
          <p className="truncate text-small font-medium text-ink">{user.agency.name}</p>
        </Topbar>
      }
    >
      {/* Restricted membership status stays visible on every portal route. */}
      {terminated && (
        <div className="mb-6">
          <Notice tone="danger" title="Membership terminated">
            This agency&apos;s KOBAEC membership has been terminated. Portal access is
            limited to existing records and appeal correspondence.
          </Notice>
        </div>
      )}
      {suspended && (
        <div className="mb-6">
          <Notice tone="danger" title="Membership suspended">
            This agency is currently suspended. Member-only actions are disabled and the
            public directory displays the suspension. Contact the secretariat for
            details.
          </Notice>
        </div>
      )}

      {children}
    </PortalShell>
  );
}
