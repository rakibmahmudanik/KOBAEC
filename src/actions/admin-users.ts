"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { z } from "zod";
import type { SystemRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { sendEmail, emailTemplates } from "@/lib/email";
import { fieldErrors } from "@/lib/validations";
import { ROLE_BASELINE, type PermissionKey } from "@/lib/permissions";

export type UserActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const inviteSchema = z.object({
  name: z.string().trim().min(2, "Enter the person's full name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z.string().trim().optional(),
  systemRole: z.enum(["ADMIN", "EXECUTIVE"]),
});

/**
 * Creates a KOBAEC staff account.
 *
 * No password is set here and none is emailed — the invitee sets their own
 * through the reset flow. A password chosen by someone else and sent over
 * email is a password two people know.
 */
export async function inviteStaffUser(
  _prev: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  const actor = await requirePermission("users.manage");

  const parsed = inviteSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true, name: true, deletedAt: true },
  });
  if (existing) {
    return {
      ok: false,
      errors: {
        email: [
          existing.deletedAt
            ? "An archived account uses this email. Contact a super admin to restore it."
            : `${existing.name} already has an account with this email.`,
        ],
      },
    };
  }

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      systemRole: data.systemRole,
      status: "PENDING_VERIFICATION",
    },
  });

  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier: user.email,
      token,
      purpose: "PASSWORD_RESET",
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await writeAudit({
    userId: actor.id,
    action: "CREATE",
    entityType: "User",
    entityId: user.id,
    entityLabel: user.name,
    description: `${actor.name} created a ${data.systemRole} account for ${user.name} (${user.email})`,
    newValue: { systemRole: data.systemRole },
  });

  const template = emailTemplates.passwordReset(user.name, token);
  void sendEmail({
    to: user.email,
    subject: "Set up your KOBAEC administrator account",
    html: template.html,
  });

  revalidatePath("/admin/users");

  return {
    ok: true,
    message: `Account created for ${user.name}. They have been emailed a link to set their password — valid for 7 days.`,
  };
}

const roleSchema = z.object({
  userId: z.string().min(1),
  systemRole: z.enum(["SUPER_ADMIN", "ADMIN", "EXECUTIVE", "AGENCY_OWNER", "AGENCY_STAFF"]),
  reason: z.string().trim().min(10, "Give a reason — it is recorded in the audit log"),
});

/**
 * Changes a system role.
 *
 * Guarded three ways: only `roles.assign` holders may call it, only a super
 * admin may mint another super admin, and nobody may demote the last one.
 */
export async function changeUserRole(
  _prev: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  const actor = await requirePermission("roles.assign");

  const parsed = roleSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const { userId, systemRole, reason } = parsed.data;

  const target = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, name: true, email: true, systemRole: true, agencyId: true },
  });
  if (!target) return { ok: false, message: "Account not found." };

  if (target.systemRole === systemRole) {
    return { ok: false, message: `${target.name} already holds that role.` };
  }

  if (systemRole === "SUPER_ADMIN" && actor.systemRole !== "SUPER_ADMIN") {
    return { ok: false, message: "Only a super admin can grant the super admin role." };
  }

  // Never leave the platform without an owner.
  if (target.systemRole === "SUPER_ADMIN" && systemRole !== "SUPER_ADMIN") {
    const others = await prisma.user.count({
      where: {
        systemRole: "SUPER_ADMIN",
        deletedAt: null,
        status: "ACTIVE",
        id: { not: target.id },
      },
    });
    if (others === 0) {
      return {
        ok: false,
        message:
          "This is the only active super admin. Promote someone else first, or you will lock everyone out.",
      };
    }
  }

  // Staff roles and agency roles are different worlds; moving between them
  // without dealing with the agency link produces an account that belongs
  // to neither.
  const isAgencyRole = (role: string) =>
    role === "AGENCY_OWNER" || role === "AGENCY_STAFF";

  if (isAgencyRole(systemRole) && !target.agencyId) {
    return {
      ok: false,
      message:
        "This account is not linked to a member agency, so it cannot hold an agency role.",
    };
  }

  if (!isAgencyRole(systemRole) && target.agencyId) {
    return {
      ok: false,
      message:
        "This account belongs to a member agency. Unlink it from the agency before giving it a KOBAEC staff role.",
    };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { systemRole: systemRole as SystemRole },
  });

  await writeAudit({
    userId: actor.id,
    action: "ROLE_CHANGE",
    entityType: "User",
    entityId: userId,
    entityLabel: target.name,
    description: `${actor.name} changed ${target.name} (${target.email}) from ${target.systemRole} to ${systemRole}. Reason: ${reason}`,
    oldValue: { systemRole: target.systemRole },
    newValue: { systemRole, reason },
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);

  return { ok: true, message: `${target.name} is now ${systemRole.replace(/_/g, " ").toLowerCase()}.` };
}

/**
 * Grants or denies a single permission on one account.
 * An explicit deny beats the role baseline, which is how you take one
 * capability away from an admin without demoting them entirely.
 */
export async function setUserPermission(
  _prev: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  const actor = await requirePermission("permissions.manage");

  const userId = String(formData.get("userId") ?? "");
  const permissionKey = String(formData.get("permissionKey") ?? "");
  const mode = String(formData.get("mode") ?? ""); // allow | deny | clear

  const target = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, name: true, systemRole: true },
  });
  if (!target) return { ok: false, message: "Account not found." };

  if (target.systemRole === "SUPER_ADMIN") {
    return {
      ok: false,
      message:
        "Super admin permissions cannot be restricted. Change the role first if that is the intent.",
    };
  }

  const permission = await prisma.permission.findUnique({
    where: { key: permissionKey },
    select: { id: true, key: true, label: true },
  });
  if (!permission) return { ok: false, message: "Unknown permission." };

  if (mode === "clear") {
    await prisma.permissionGrant.deleteMany({
      where: { permissionId: permission.id, userId },
    });
  } else {
    const granted = mode === "allow";
    await prisma.permissionGrant.upsert({
      where: { permissionId_userId: { permissionId: permission.id, userId } },
      create: {
        permissionId: permission.id,
        userId,
        granted,
        grantedById: actor.id,
      },
      update: { granted, grantedById: actor.id },
    });
  }

  await writeAudit({
    userId: actor.id,
    action: "PERMISSION_CHANGE",
    entityType: "User",
    entityId: userId,
    entityLabel: target.name,
    description: `${actor.name} ${
      mode === "clear" ? `removed the override on "${permission.label}" for` : `set ${mode} for "${permission.label}" on`
    } ${target.name}`,
  });

  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: "Permission updated." };
}

/** Suspends or reactivates an account. */
export async function changeUserStatus(
  _prev: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  const actor = await requirePermission("users.manage");

  const userId = String(formData.get("userId") ?? "");
  const status = String(formData.get("status") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!["ACTIVE", "SUSPENDED", "DISABLED"].includes(status)) {
    return { ok: false, message: "Unknown account status." };
  }
  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const target = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, name: true, email: true, status: true, systemRole: true },
  });
  if (!target) return { ok: false, message: "Account not found." };

  if (target.id === actor.id) {
    return { ok: false, message: "You cannot change your own account status." };
  }

  if (target.systemRole === "SUPER_ADMIN" && status !== "ACTIVE") {
    const others = await prisma.user.count({
      where: {
        systemRole: "SUPER_ADMIN",
        deletedAt: null,
        status: "ACTIVE",
        id: { not: target.id },
      },
    });
    if (others === 0) {
      return { ok: false, message: "This is the only active super admin." };
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { status: status as never },
  });

  await writeAudit({
    userId: actor.id,
    action: status === "ACTIVE" ? "REINSTATE" : "SUSPEND",
    entityType: "User",
    entityId: userId,
    entityLabel: target.name,
    description: `${actor.name} changed ${target.name} (${target.email}) from ${target.status} to ${status}. Reason: ${reason}`,
    oldValue: { status: target.status },
    newValue: { status, reason },
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);

  return { ok: true, message: `${target.name} is now ${status.toLowerCase()}.` };
}

/** Sends a password-setup link. Used when someone is locked out. */
export async function sendPasswordSetupLink(
  _prev: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  const actor = await requirePermission("users.manage");

  const userId = String(formData.get("userId") ?? "");
  const target = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, name: true, email: true },
  });
  if (!target) return { ok: false, message: "Account not found." };

  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier: target.email,
      token,
      purpose: "PASSWORD_RESET",
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const template = emailTemplates.passwordReset(target.name, token);
  void sendEmail({ to: target.email, subject: template.subject, html: template.html });

  await writeAudit({
    userId: actor.id,
    action: "UPDATE",
    entityType: "User",
    entityId: userId,
    entityLabel: target.name,
    description: `${actor.name} sent a password reset link to ${target.name} (${target.email})`,
  });

  return { ok: true, message: `Reset link sent to ${target.email}, valid for 24 hours.` };
}

/** Effective permissions for one account, with where each one came from. */
export async function userPermissionDetail(userId: string) {
  await requirePermission("users.view");

  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: {
      permissionGrants: { include: { permission: true } },
      executivePositions: {
        where: { isActive: true, deletedAt: null },
        include: { permissionGrants: { include: { permission: true } } },
      },
      agency: { select: { id: true, name: true, membershipId: true } },
      loginHistory: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });

  if (!user) return null;

  const baseline = new Set<string>(ROLE_BASELINE[user.systemRole]);
  const positionGrants = new Map<string, boolean>();
  for (const position of user.executivePositions) {
    for (const grant of position.permissionGrants) {
      positionGrants.set(grant.permission.key, grant.granted);
    }
  }
  const userGrants = new Map(
    user.permissionGrants.map((g) => [g.permission.key, g.granted]),
  );

  const all = await prisma.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] });

  const rows = all.map((permission) => {
    const key = permission.key as PermissionKey;
    const fromBaseline = baseline.has(key);
    const fromPosition = positionGrants.get(key);
    const fromUser = userGrants.get(key);

    // Same order the runtime resolver uses.
    let effective = fromBaseline;
    if (fromPosition !== undefined) effective = fromPosition;
    if (fromUser !== undefined) effective = fromUser;
    if (user.systemRole === "SUPER_ADMIN") effective = true;

    return {
      key: permission.key,
      module: permission.module,
      label: permission.label,
      fromBaseline,
      fromPosition,
      fromUser,
      effective,
    };
  });

  return { user, rows };
}
