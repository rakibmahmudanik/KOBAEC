"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { randomBytes, randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { sendEmail, emailTemplates } from "@/lib/email";
import { writeAudit } from "@/lib/audit";
import { fieldErrors, blankToUndefined } from "@/lib/validations";
import { formatDate } from "@/lib/utils";

export type ExecutiveActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const positionSchema = z.object({
  userId: z.string().optional(),
  /** "existing" picks an account already on the platform; "new" creates one. */
  personMode: z.enum(["existing", "new"]).default("existing"),
  newName: z.string().trim().optional(),
  newEmail: z.string().trim().toLowerCase().optional(),
  newPhone: z.string().trim().optional(),
  position: z.enum([
    "PRESIDENT",
    "VICE_PRESIDENT",
    "GENERAL_SECRETARY",
    "JOINT_SECRETARY",
    "TREASURER",
    "EXECUTIVE_MEMBER",
  ]),
  title: z.string().trim().optional(),
  termStart: z.coerce.date({
    errorMap: () => ({ message: "Choose a valid term start date" }),
  }),
  termEnd: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  displayOrder: z.coerce.number().int().min(0).default(0),
  bio: z.string().trim().optional(),
  photoUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v),
      "Enter a relative path (e.g. /committee/member.webp) or https:// URL",
    )
    .optional(),
  publicEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  publicPhone: z.string().trim().optional(),
});

const COMMITTEE_PHOTO_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_COMMITTEE_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

async function saveCommitteePhotoFile(
  file: File,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (file.size > MAX_COMMITTEE_PHOTO_BYTES) {
    return { ok: false, error: "Portrait photo must be 2 MB or smaller." };
  }
  const ext = COMMITTEE_PHOTO_MIME[file.type];
  if (!ext) {
    return { ok: false, error: "Portrait photo must be JPG, PNG, or WebP." };
  }
  try {
    const dir = path.join(process.cwd(), "public", "uploads", "committee");
    await mkdir(dir, { recursive: true });
    const filename = `${Date.now()}-${randomUUID()}${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(dir, filename), bytes);
    return { ok: true, url: `/uploads/committee/${filename}` };
  } catch (error) {
    console.error("[executive] failed to write committee portrait", error);
    return {
      ok: false,
      error:
        "Could not store uploaded photo on this server filesystem. Enter a public image path or URL instead.",
    };
  }
}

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
    return {
      ok: false,
      message: "Term end must be after term start.",
      errors: { termEnd: ["Term end must be after term start"] },
    };
  }

  let resolvedPhotoUrl = data.photoUrl || undefined;
  const photoFile = formData.get("photoFile");
  if (photoFile instanceof File && photoFile.size > 0) {
    const uploaded = await saveCommitteePhotoFile(photoFile);
    if (!uploaded.ok) {
      return {
        ok: false,
        message: uploaded.error,
        errors: { photoFile: [uploaded.error] },
      };
    }
    resolvedPhotoUrl = uploaded.url;
  }

  // A committee can be built from nothing — the first officers will not have
  // accounts yet, so the appointment form can create one rather than forcing a
  // detour through Users & roles. No password is set here; they receive a link
  // and choose their own.
  let setupToken: { token: string; name: string; email: string } | null = null;
  let userId = data.userId ?? "";

  if (!positionId && data.personMode === "new") {
    const name = data.newName ?? "";
    const email = data.newEmail ?? "";

    if (name.length < 2) {
      return {
        ok: false,
        message: "Enter the officer's full name.",
        errors: { newName: ["Enter the officer's full name"] },
      };
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return {
        ok: false,
        message: "Enter a valid email address for the new officer.",
        errors: { newEmail: ["Enter a valid email address"] },
      };
    }

    const clash = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, systemRole: true },
    });
    if (clash) {
      const msg = `${clash.name} already has an account with this email. Choose "An existing account" and pick them from the list instead.`;
      return {
        ok: false,
        message: msg,
        errors: {
          newEmail: [msg],
        },
      };
    }

    const token = randomBytes(32).toString("hex");
    let created: { id: string };
    try {
      created = await prisma.$transaction(async (tx) => {
        const account = await tx.user.create({
          data: {
            name,
            email,
            phone: data.newPhone || null,
            systemRole: "EXECUTIVE",
            status: "PENDING_VERIFICATION",
          },
        });
        await tx.verificationToken.create({
          data: {
            identifier: email,
            token,
            purpose: "PASSWORD_RESET",
            expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
        return account;
      });
    } catch (error) {
      console.error("[executive] failed to create executive user", error);
      return {
        ok: false,
        message: "Could not create the officer account. Please check the details and try again.",
      };
    }

    await writeAudit({
      userId: actor.id,
      action: "CREATE",
      entityType: "User",
      entityId: created.id,
      entityLabel: name,
      description: `${actor.name} created an executive account for ${name} (${email}) while appointing them to the committee`,
    });

    userId = created.id;
    setupToken = { token, name, email };
  }

  if (!userId) {
    return {
      ok: false,
      message: "Choose the person holding this seat.",
      errors: { userId: ["Choose the person holding this seat"] },
    };
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, name: true, email: true, systemRole: true },
  });
  if (!user) return { ok: false, message: "That account no longer exists." };

  // Agency owners cannot sit on the committee while representing a member —
  // the conflict of interest is the whole reason the committee exists.
  if (user.systemRole === "AGENCY_OWNER" || user.systemRole === "AGENCY_STAFF") {
    const msg =
      "This account belongs to a member agency. Committee seats are held by KOBAEC officers, not agency staff.";
    return {
      ok: false,
      message: msg,
      errors: {
        userId: [msg],
      },
    };
  }

  const payload = {
    userId,
    position: data.position,
    title: data.title || null,
    termStart: data.termStart,
    termEnd: data.termEnd ?? null,
    displayOrder: data.displayOrder,
    bio: data.bio || null,
    ...(resolvedPhotoUrl !== undefined
      ? { photoUrl: resolvedPhotoUrl }
      : positionId && data.photoUrl === ""
        ? { photoUrl: null }
        : {}),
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

    try {
      await prisma.executivePosition.update({ where: { id: positionId }, data: payload });
    } catch (error) {
      console.error("[executive] failed to update committee seat", error);
      return { ok: false, message: "Could not save changes to this committee seat." };
    }

    await writeAudit({
      userId: actor.id,
      action: "UPDATE",
      entityType: "ExecutivePosition",
      entityId: positionId,
      entityLabel: `${data.position} — ${user.name}`,
      description: `${actor.name} updated the ${data.position.replace(/_/g, " ").toLowerCase()} seat held by ${user.name}`,
    });
  } else {
    let created: { id: string };
    try {
      created = await prisma.executivePosition.create({ data: payload });
    } catch (error) {
      console.error("[executive] failed to create committee seat", error);
      return { ok: false, message: "Could not appoint this committee seat." };
    }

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

  if (setupToken) {
    const template = emailTemplates.passwordReset(setupToken.name, setupToken.token);
    void sendEmail({
      to: setupToken.email,
      subject: "Set up your KOBAEC executive committee account",
      html: template.html,
    });
  }

  revalidateTag("executive");
  revalidatePath("/admin/executive");
  revalidatePath("/executive-committee");
  revalidatePath("/");

  return {
    ok: true,
    message: positionId
      ? "Seat updated."
      : setupToken
        ? `${user.name} appointed. They have been emailed a link to set their password, valid for 7 days.`
        : `${user.name} appointed.`,
  };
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

  revalidateTag("executive");
  revalidatePath("/admin/executive");
  revalidatePath("/executive-committee");
  revalidatePath("/");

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
