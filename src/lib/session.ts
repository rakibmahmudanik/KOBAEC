import { cache } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import type { SystemRole } from "@prisma/client";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  resolvePermissions,
  isStaffRole,
  type PermissionKey,
} from "@/lib/permissions";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  systemRole: SystemRole;
  agencyId: string | null;
  twoFactorEnabled: boolean;
  permissions: Set<PermissionKey>;
  agency: {
    id: string;
    name: string;
    membershipId: string | null;
    status: string;
    standingStatus: string;
  } | null;
  /** Agency-scoped keys the owner granted this staff account. */
  staffPermissions: string[];
};

/**
 * Loads the authenticated user with their fully-resolved permission set.
 * `cache()` dedupes this across a single React render pass, so calling it in
 * a layout and again in a page costs one query.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findFirst({
    where: { id: session.user.id, deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      systemRole: true,
      status: true,
      agencyId: true,
      twoFactorEnabled: true,
    },
  });

  // Token outlived the account, or the account was disabled mid-session.
  if (!user || user.status !== "ACTIVE") return null;

  const needsGrants = user.systemRole !== "SUPER_ADMIN";
  const needsPositions = needsGrants && isStaffRole(user.systemRole);
  const needsStaffProfile = user.systemRole === "AGENCY_STAFF";

  const [userGrantRows, positionRows, staffProfile, agency] = await Promise.all([
    needsGrants
      ? prisma.permissionGrant.findMany({
          where: { userId: user.id },
          select: { granted: true, permission: { select: { key: true } } },
        })
      : Promise.resolve([]),
    needsPositions
      ? prisma.executivePosition.findMany({
          where: { userId: user.id, isActive: true, deletedAt: null },
          select: {
            permissionGrants: {
              select: { granted: true, permission: { select: { key: true } } },
            },
          },
        })
      : Promise.resolve([]),
    needsStaffProfile
      ? prisma.agencyStaff.findUnique({
          where: { userId: user.id },
          select: { permissions: true },
        })
      : Promise.resolve(null),
    user.agencyId
      ? prisma.agency.findUnique({
          where: { id: user.agencyId },
          select: {
            id: true,
            name: true,
            membershipId: true,
            status: true,
            standingStatus: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const positionGrants = positionRows.flatMap((p) =>
    p.permissionGrants.map((g) => ({
      key: g.permission.key,
      granted: g.granted,
    })),
  );
  const userGrants = userGrantRows.map((g) => ({
    key: g.permission.key,
    granted: g.granted,
  }));

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    systemRole: user.systemRole,
    agencyId: user.agencyId,
    twoFactorEnabled: user.twoFactorEnabled,
    permissions: resolvePermissions({
      systemRole: user.systemRole,
      positionGrants,
      userGrants,
    }),
    agency,
    staffPermissions: staffProfile?.permissions ?? [],
  };
});

/** Redirects to /login when unauthenticated. */
export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Requires a KOBAEC back-office role (super admin / admin / executive). */
export async function requireStaff(): Promise<CurrentUser> {
  const user = await requireAuth();
  if (!isStaffRole(user.systemRole)) redirect("/portal");
  return user;
}

export async function requirePermission(
  permission: PermissionKey,
): Promise<CurrentUser> {
  const user = await requireAuth();
  if (!user.permissions.has(permission)) {
    redirect("/unauthorized");
  }
  return user;
}

export async function requireAnyPermission(
  permissions: PermissionKey[],
): Promise<CurrentUser> {
  const user = await requireAuth();
  if (!permissions.some((p) => user.permissions.has(p))) {
    redirect("/unauthorized");
  }
  return user;
}

export function can(user: CurrentUser | null, permission: PermissionKey): boolean {
  return Boolean(user?.permissions.has(permission));
}

/**
 * Ownership check for agency-scoped data.
 *
 * Holding an agency permission key never grants access to *another* agency's
 * records — only staff roles can read across agencies, and only when they also
 * hold the relevant view permission.
 */
export function canAccessAgency(
  user: CurrentUser,
  agencyId: string,
  staffPermission: PermissionKey = "members.view",
): boolean {
  if (user.agencyId === agencyId) return true;
  if (isStaffRole(user.systemRole) && user.permissions.has(staffPermission)) {
    return true;
  }
  return false;
}

export async function requireAgencyAccess(
  agencyId: string,
  staffPermission: PermissionKey = "members.view",
): Promise<CurrentUser> {
  const user = await requireAuth();
  if (!canAccessAgency(user, agencyId, staffPermission)) {
    redirect("/unauthorized");
  }
  return user;
}

/** Requires the caller to be the owner of the given agency. */
export async function requireAgencyOwner(agencyId: string): Promise<CurrentUser> {
  const user = await requireAuth();
  const isOwner =
    user.systemRole === "AGENCY_OWNER" && user.agencyId === agencyId;
  if (!isOwner && user.systemRole !== "SUPER_ADMIN") {
    redirect("/unauthorized");
  }
  return user;
}

/** Client IP + user agent for audit trails, behind Vercel's proxy headers. */
export async function getRequestMeta(): Promise<{
  ipAddress: string | null;
  userAgent: string | null;
}> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  return {
    ipAddress: forwarded?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null,
    userAgent: h.get("user-agent"),
  };
}
