"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { fieldErrors } from "@/lib/validations";
import { formatDate } from "@/lib/utils";

export type ExecutiveActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const positionSchema = z.object({
  userId: z.string().min(1, "Choose the person holding this seat"),
  position: z.enum([
    "PRESIDENT",
    "VICE_PRESIDENT",
    "GENERAL_SECRETARY",
    "JOINT_SECRETARY",
    "TREASURER",
    "EXECUTIVE_MEMBER",
  ]),
  title: z.string().trim().optional(),
  termStart: z.coerce.date(),
  termEnd: z.coerce.date().optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  bio: z.string().trim().optional(),
  publicEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  publicPhone: z.string().trim().optional(),
});

/**
 * Creates or updates a committee seat.
 *
 * Appointing someone also promotes their account to the EXECUTIVE role — the
 * seat and the access have to move together, or a committee member cannot
 * reach the papers they are meant to be deciding on.
 */
export async function saveExecutivePosition(
  _prev: ExecutiveActionState,
  formData: FormData,
): Promise<ExecutiveActionState> {
  const actor = await requirePermission("executive.manage");

  const positionId = String(formData.get("positionId") ?? "");
  const raw = Object.fromEntries(formData.entries());
  const parsed = positionSchema.safeParse({
    ...raw,
    termEnd: raw.termEnd || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  if (data.termEnd && data.termEnd <= data.termStart) {
    return { ok: false, errors: { termEnd: ["Term end must be after term start"] } };
  }

  const user = await prisma.user.findFirst({
    where: { id: data.userId, deletedAt: null },
    select: { id: true, name: true, email: true, systemRole: true },
  });
  if (!user) return { ok: false, message: "That account no longer exists." };

  // Agency owners cannot sit on the committee while representing a member —
  // the conflict of interest is the whole reason the committee exists.
  if (user.systemRole === "AGENCY_OWNER" || user.systemRole === "AGENCY_STAFF") {
    return {
      ok: false,
      errors: {
        userId: [
          "This account belongs to a member agency. Committee seats are held by KOBAEC officers, not agency staff.",
        ],
      },
    };
  }

  const payload = {
    userId: data.userId,
    position: data.position,
    title: data.title || null,
    termStart: data.termStart,
    termEnd: data.termEnd ?? null,
    displayOrder: data.displayOrder,
    bio: data.bio || null,
    publicEmail: data.publicEmail || null,
    publicPhone: data.publicPhone || null,
    isActive: !data.termEnd || data.termEnd > new Date(),
  };

  if (positionId) {
    const existing = await prisma.executivePosition.findFirst({
      where: { id: positionId, deletedAt: null },
      select: { id: true, position: true, user: { select: { name: true } } },
    });
    if (!existing) return { ok: false, message: "Committee seat not found." };

    await prisma.executivePosition.update({ where: { id: positionId }, data: payload });

    await writeAudit({
      userId: actor.id,
      action: "UPDATE",
      entityType: "ExecutivePosition",
      entityId: positionId,
      entityLabel: `${data.position} — ${user.name}`,
      description: `${actor.name} updated the ${data.position.replace(/_/g, " ").toLowerCase()} seat held by ${user.name}`,
    });
  } else {
    const created = await prisma.executivePosition.create({ data: payload });

    // Grant the role the seat requires.
    if (user.systemRole !== "EXECUTIVE" && user.systemRole !== "SUPER_ADMIN") {
      await prisma.user.update({
        where: { id: user.id },
        data: { systemRole: "EXECUTIVE" },
      });

      await writeAudit({
        userId: actor.id,
        action: "ROLE_CHANGE",
        entityType: "User",
        entityId: user.id,
        entityLabel: user.name,
        description: `${actor.name} changed ${user.name} from ${user.systemRole} to EXECUTIVE on appointment to the committee`,
        oldValue: { systemRole: user.systemRole },
        newValue: { systemRole: "EXECUTIVE" },
      });
    }

    await writeAudit({
      userId: actor.id,
      action: "CREATE",
      entityType: "ExecutivePosition",
      entityId: created.id,
      entityLabel: `${data.position} — ${user.name}`,
      description: `${actor.name} appointed ${user.name} as ${data.position.replace(/_/g, " ").toLowerCase()}, term from ${formatDate(data.termStart)}`,
    });
  }

  revalidatePath("/admin/executive");
  revalidatePath("/executive-committee");

  return { ok: true, message: positionId ? "Seat updated." : `${user.name} appointed.` };
}

/**
 * Ends a term.
 *
 * The seat is retained as history rather than deleted — who held office when
 * is part of the association's record. The account keeps its EXECUTIVE role
 * only if it still holds another active seat.
 */
export async function endExecutiveTerm(
  _prev: ExecutiveActionState,
  formData: FormData,
): Promise<ExecutiveActionState> {
  const actor = await requirePermission("executive.manage");

  const positionId = String(formData.get("positionId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const position = await prisma.executivePosition.findFirst({
    where: { id: positionId, deletedAt: null },
    select: {
      id: true,
      position: true,
      userId: true,
      user: { select: { id: true, name: true, systemRole: true } },
    },
  });
  if (!position) return { ok: false, message: "Committee seat not found." };

  await prisma.executivePosition.update({
    where: { id: positionId },
    data: { isActive: false, termEnd: new Date() },
  });

  // Does this person still sit on the committee in some other capacity?
  const remaining = await prisma.executivePosition.count({
    where: { userId: position.userId, isActive: true, deletedAt: null },
  });

  if (remaining === 0 && position.user.systemRole === "EXECUTIVE") {
    await prisma.user.update({
      where: { id: position.userId },
      data: { systemRole: "ADMIN" },
    });

    await writeAudit({
      userId: actor.id,
      action: "ROLE_CHANGE",
      entityType: "User",
      entityId: position.userId,
      entityLabel: position.user.name,
      description: `${actor.name} moved ${position.user.name} from EXECUTIVE to ADMIN — no active committee seat remains`,
      oldValue: { systemRole: "EXECUTIVE" },
      newValue: { systemRole: "ADMIN" },
    });
  }

  await writeAudit({
    userId: actor.id,
    action: "UPDATE",
    entityType: "ExecutivePosition",
    entityId: positionId,
    entityLabel: `${position.position} — ${position.user.name}`,
    description: `${actor.name} ended ${position.user.name}'s term as ${position.position.replace(/_/g, " ").toLowerCase()}. Reason: ${reason}`,
  });

  revalidatePath("/admin/executive");
  revalidatePath("/executive-committee");

  return { ok: true, message: `${position.user.name}'s term ended.` };
}

/**
 * Attaches or removes a permission grant on a committee seat.
 * Grants follow the seat, not the person — a new treasurer inherits the
 * treasurer's permissions without anyone remembering to re-apply them.
 */
export async function setPositionPermission(
  _prev: ExecutiveActionState,
  formData: FormData,
): Promise<ExecutiveActionState> {
  const actor = await requirePermission("permissions.manage");

  const positionId = String(formData.get("positionId") ?? "");
  const permissionKey = String(formData.get("permissionKey") ?? "");
  const mode = String(formData.get("mode") ?? ""); // allow | deny | clear

  const position = await prisma.executivePosition.findFirst({
    where: { id: positionId, deletedAt: null },
    select: { id: true, position: true, user: { select: { name: true } } },
  });
  if (!position) return { ok: false, message: "Committee seat not found." };

  const permission = await prisma.permission.findUnique({
    where: { key: permissionKey },
    select: { id: true, key: true, label: true },
  });
  if (!permission) return { ok: false, message: "Unknown permission." };

  if (mode === "clear") {
    await prisma.permissionGrant.deleteMany({
      where: { permissionId: permission.id, executivePositionId: positionId },
    });
  } else {
    const granted = mode === "allow";
    await prisma.permissionGrant.upsert({
      where: {
        permissionId_executivePositionId: {
          permissionId: permission.id,
          executivePositionId: positionId,
        },
      },
      create: {
        permissionId: permission.id,
        executivePositionId: positionId,
        granted,
        grantedById: actor.id,
      },
      update: { granted, grantedById: actor.id },
    });
  }

  await writeAudit({
    userId: actor.id,
    action: "PERMISSION_CHANGE",
    entityType: "ExecutivePosition",
    entityId: positionId,
    entityLabel: `${position.position} — ${position.user.name}`,
    description: `${actor.name} ${
      mode === "clear" ? "removed the override on" : `set ${mode} for`
    } "${permission.label}" on the ${position.position.replace(/_/g, " ").toLowerCase()} seat`,
  });

  revalidatePath("/admin/executive");
  return { ok: true, message: "Permission updated." };
}

/** Accounts eligible to hold a committee seat. */
export async function eligibleOfficers() {
  await requirePermission("executive.manage");

  return prisma.user.findMany({
    where: {
      deletedAt: null,
      status: { in: ["ACTIVE", "PENDING_VERIFICATION"] },
      systemRole: { in: ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"] },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, systemRole: true },
  });
}
