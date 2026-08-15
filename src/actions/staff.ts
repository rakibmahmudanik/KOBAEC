"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { writeAudit } from "@/lib/audit";
import { sendEmail, emailTemplates } from "@/lib/email";
import { STAFF_PERMISSIONS, STAFF_ROLES } from "@/lib/staff-permissions";
import { fieldErrors } from "@/lib/validations";

export type StaffActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const staffSchema = z.object({
  agencyId: z.string().min(1),
  name: z.string().trim().min(2, "Enter the staff member's full name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?880|0)1[3-9]\d{8}$/, "Enter a valid Bangladeshi mobile number")
    .optional()
    .or(z.literal("")),
  role: z.enum(STAFF_ROLES),
  jobTitle: z.string().trim().optional(),
});

/**
 * Confirms the caller may administer this agency's staff: either the agency's
 * own owner, or KOBAEC staff holding members.edit.
 */
async function assertCanManageStaff(agencyId: string) {
  const user = await requireAuth();

  const isOwner =
    user.agencyId === agencyId && user.permissions.has("agency.staff.manage");
  const isKobaecStaff =
    isStaffRole(user.systemRole) && user.permissions.has("members.edit");

  if (!isOwner && !isKobaecStaff) {
    return { user, allowed: false as const };
  }
  return { user, allowed: true as const };
}

export async function inviteStaffMember(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  const parsed = staffSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;
  const { user, allowed } = await assertCanManageStaff(data.agencyId);
  if (!allowed) {
    return { ok: false, message: "You cannot manage staff for this agency." };
  }

  const agency = await prisma.agency.findFirst({
    where: { id: data.agencyId, deletedAt: null },
    select: { id: true, name: true, status: true },
  });
  if (!agency) return { ok: false, message: "Agency not found." };

  if (agency.status === "TERMINATED") {
    return { ok: false, message: "A terminated agency cannot add staff accounts." };
  }

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true, name: true, agencyId: true },
  });
  if (existing) {
    return {
      ok: false,
      errors: {
        email: [
          existing.agencyId === data.agencyId
            ? `${existing.name} is already on this agency's staff.`
            : "That email already belongs to another account on the platform.",
        ],
      },
    };
  }

  const permissions = formData
    .getAll("permissions")
    .map(String)
    .filter((key) => STAFF_PERMISSIONS.some((p) => p.key === key));

  const created = await prisma.$transaction(async (tx) => {
    const account = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        systemRole: "AGENCY_STAFF",
        status: "PENDING_VERIFICATION",
        agencyId: data.agencyId,
      },
    });

    await tx.agencyStaff.create({
      data: {
        agencyId: data.agencyId,
        userId: account.id,
        role: data.role,
        jobTitle: data.jobTitle || null,
        permissions,
        isActive: true,
      },
    });

    const token = randomBytes(32).toString("hex");
    await tx.verificationToken.create({
      data: {
        identifier: account.email,
        token,
        purpose: "PASSWORD_RESET",
        expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return { account, token };
  });

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "AgencyStaff",
    entityId: created.account.id,
    entityLabel: `${agency.name} — ${data.name}`,
    description: `${user.name} added ${data.name} as ${data.role.replace(/_/g, " ").toLowerCase()} at ${agency.name}`,
  });

  const template = emailTemplates.passwordReset(data.name, created.token);
  void sendEmail({
    to: data.email,
    subject: `Set up your KOBAEC account for ${agency.name}`,
    html: template.html,
  });

  revalidatePath("/portal/staff");
  revalidatePath(`/admin/members/${data.agencyId}`);

  return {
    ok: true,
    message: `${data.name} added. They have been emailed a link to set their password, valid for 7 days.`,
  };
}

export async function updateStaffMember(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  const staffId = String(formData.get("staffId") ?? "");

  const staff = await prisma.agencyStaff.findFirst({
    where: { id: staffId, deletedAt: null },
    select: {
      id: true,
      agencyId: true,
      role: true,
      user: { select: { id: true, name: true } },
      agency: { select: { name: true } },
    },
  });
  if (!staff) return { ok: false, message: "Staff member not found." };

  const { user, allowed } = await assertCanManageStaff(staff.agencyId);
  if (!allowed) {
    return { ok: false, message: "You cannot manage staff for this agency." };
  }

  const role = String(formData.get("role") ?? staff.role);
  const jobTitle = String(formData.get("jobTitle") ?? "").trim();
  const permissions = formData
    .getAll("permissions")
    .map(String)
    .filter((key) => STAFF_PERMISSIONS.some((p) => p.key === key));

  await prisma.agencyStaff.update({
    where: { id: staffId },
    data: { role: role as never, jobTitle: jobTitle || null, permissions },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "AgencyStaff",
    entityId: staffId,
    entityLabel: `${staff.agency.name} — ${staff.user.name}`,
    description: `${user.name} updated ${staff.user.name}'s role and access at ${staff.agency.name} (${permissions.length} permission(s) granted)`,
  });

  revalidatePath("/portal/staff");
  revalidatePath(`/admin/members/${staff.agencyId}`);

  return { ok: true, message: `${staff.user.name} updated.` };
}

/**
 * Deactivates or restores a staff account.
 *
 * Deactivating disables the login but keeps the record — the audit trail must
 * still resolve who did what, and deleting the account would orphan it.
 */
export async function setStaffActive(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  const staffId = String(formData.get("staffId") ?? "");
  const activate = formData.get("activate") === "true";
  const reason = String(formData.get("reason") ?? "").trim();

  const staff = await prisma.agencyStaff.findFirst({
    where: { id: staffId, deletedAt: null },
    select: {
      id: true,
      agencyId: true,
      isActive: true,
      userId: true,
      user: { select: { name: true, email: true } },
      agency: { select: { name: true } },
    },
  });
  if (!staff) return { ok: false, message: "Staff member not found." };

  const { user, allowed } = await assertCanManageStaff(staff.agencyId);
  if (!allowed) {
    return { ok: false, message: "You cannot manage staff for this agency." };
  }

  if (!activate && reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  await prisma.$transaction([
    prisma.agencyStaff.update({
      where: { id: staffId },
      data: { isActive: activate },
    }),
    prisma.user.update({
      where: { id: staff.userId },
      data: { status: activate ? "ACTIVE" : "DISABLED" },
    }),
  ]);

  await writeAudit({
    userId: user.id,
    action: activate ? "REINSTATE" : "SUSPEND",
    entityType: "AgencyStaff",
    entityId: staffId,
    entityLabel: `${staff.agency.name} — ${staff.user.name}`,
    description: `${user.name} ${activate ? "reactivated" : "deactivated"} ${staff.user.name} (${staff.user.email}) at ${staff.agency.name}${reason ? `. Reason: ${reason}` : ""}`,
  });

  revalidatePath("/portal/staff");
  revalidatePath(`/admin/members/${staff.agencyId}`);

  return {
    ok: true,
    message: `${staff.user.name} ${activate ? "reactivated" : "deactivated"}.`,
  };
}

export async function listAgencyStaff(agencyId: string) {
  return prisma.agencyStaff.findMany({
    where: { agencyId, deletedAt: null },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          lastLoginAt: true,
        },
      },
    },
  });
}
