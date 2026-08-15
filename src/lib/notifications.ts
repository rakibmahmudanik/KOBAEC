import type { NotificationType, AudienceScope } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { APP_URL } from "@/lib/env";

/**
 * Notification fan-out.
 *
 * In-app rows are written synchronously (members must see the badge
 * immediately). Email is fire-and-forget so a slow provider never blocks the
 * request. SMS and WhatsApp channels are modelled in the schema and dispatch
 * here once a provider is configured.
 */

type NotifyInput = {
  userIds: string[];
  type: NotificationType;
  title: string;
  body?: string;
  actionUrl?: string;
  entityType?: string;
  entityId?: string;
  email?: { subject: string; html: string };
};

export async function notify(input: NotifyInput): Promise<void> {
  if (input.userIds.length === 0) return;

  const users = await prisma.user.findMany({
    where: { id: { in: input.userIds }, deletedAt: null, status: "ACTIVE" },
    select: { id: true, email: true, agencyId: true },
  });

  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      agencyId: u.agencyId,
      type: input.type,
      title: input.title,
      body: input.body,
      actionUrl: input.actionUrl,
      entityType: input.entityType,
      entityId: input.entityId,
      channels: input.email ? ["IN_APP", "EMAIL"] : ["IN_APP"],
    })),
  });

  if (input.email && users.length > 0) {
    void Promise.all(
      users.map((u) =>
        sendEmail({
          to: u.email,
          subject: input.email!.subject,
          html: input.email!.html,
        }),
      ),
    ).catch((error) => console.error("[notifications] email fan-out failed", error));
  }
}

/** Resolves an audience scope to the set of user IDs that should be notified. */
export async function resolveAudience(
  scope: AudienceScope,
  specificAgencyIds: string[] = [],
): Promise<string[]> {
  switch (scope) {
    case "ALL_MEMBERS": {
      const users = await prisma.user.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          systemRole: { in: ["AGENCY_OWNER", "AGENCY_STAFF"] },
          agency: { status: "ACTIVE", deletedAt: null },
        },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    case "EXECUTIVE_ONLY": {
      const users = await prisma.user.findMany({
        where: { deletedAt: null, status: "ACTIVE", systemRole: "EXECUTIVE" },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    case "ADMINS_ONLY": {
      const users = await prisma.user.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          systemRole: { in: ["SUPER_ADMIN", "ADMIN"] },
        },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    case "SPECIFIC_AGENCIES": {
      if (specificAgencyIds.length === 0) return [];
      const users = await prisma.user.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          agencyId: { in: specificAgencyIds },
        },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    default:
      return [];
  }
}

/** Owners of the given agencies — the accounts that must act on compliance items. */
export async function agencyOwnerIds(agencyIds: string[]): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: {
      agencyId: { in: agencyIds },
      systemRole: "AGENCY_OWNER",
      status: "ACTIVE",
      deletedAt: null,
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

export async function markNotificationRead(
  notificationId: string,
  userId: string,
): Promise<void> {
  await prisma.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const { count } = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return count;
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export function absoluteUrl(path: string): string {
  return `${APP_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
