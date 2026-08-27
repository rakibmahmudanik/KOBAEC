"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ComplaintStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { generateComplaintReference } from "@/lib/identifiers";
import { uploadFile } from "@/lib/storage";
import { writeAudit } from "@/lib/audit";
import { notify, resolveAudience, agencyOwnerIds } from "@/lib/notifications";
import { fieldErrors, blankToUndefined } from "@/lib/validations";
import {
  complaintRole,
  canManageWorkflow,
  canRespond,
  canViewComplaint,
  canTransition,
  complaintScopeFilter,
} from "@/lib/complaint-access";

export type ComplaintActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const complaintSchema = z.object({
  respondentAgencyId: z.string().optional(),
  respondentName: z.string().trim().optional(),
  category: z.enum([
    "STUDENT_POACHING",
    "FALSE_ADVERTISEMENT",
    "PAYMENT_DISPUTE",
    "MEMBER_MISCONDUCT",
    "UNIVERSITY_ISSUE",
    "POLICY_VIOLATION",
    "DOCUMENT_FRAUD",
    "STUDENT_TRANSFER_ISSUE",
    "OTHER",
  ]),
  subject: z.string().trim().min(5, "Give the complaint a clear subject"),
  description: z
    .string()
    .trim()
    .min(50, "Describe what happened in enough detail to be investigated"),
  incidentDate: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  requestedResolution: z.string().trim().optional(),
  declaration: z.literal("on", {
    errorMap: () => ({ message: "Confirm the declaration before submitting" }),
  }),
});

/**
 * Files a complaint against a member agency.
 *
 * Severity is inferred from category rather than chosen by the complainant —
 * a party to a dispute is not a neutral judge of how serious it is, and
 * document fraud is critical regardless of who reports it.
 */
const CATEGORY_SEVERITY: Record<string, "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"> = {
  DOCUMENT_FRAUD: "CRITICAL",
  PAYMENT_DISPUTE: "HIGH",
  STUDENT_POACHING: "HIGH",
  FALSE_ADVERTISEMENT: "MEDIUM",
  MEMBER_MISCONDUCT: "HIGH",
  POLICY_VIOLATION: "MEDIUM",
  STUDENT_TRANSFER_ISSUE: "MEDIUM",
  UNIVERSITY_ISSUE: "MEDIUM",
  OTHER: "LOW",
};

export async function submitComplaint(
  _prev: ComplaintActionState,
  formData: FormData,
): Promise<ComplaintActionState> {
  const user = await requireAuth();

  if (!user.permissions.has("complaints.submit")) {
    return {
      ok: false,
      message: "Only the agency owner account can file a complaint on the agency's behalf.",
    };
  }

  const parsed = complaintSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  if (!data.respondentAgencyId && !data.respondentName?.trim()) {
    return {
      ok: false,
      errors: {
        respondentAgencyId: ["Name the agency, or describe who the complaint is against"],
      },
    };
  }

  // An agency cannot complain about itself; that is a support request.
  if (data.respondentAgencyId && data.respondentAgencyId === user.agencyId) {
    return {
      ok: false,
      errors: { respondentAgencyId: ["You cannot file a complaint against your own agency"] },
    };
  }

  const referenceNumber = await generateComplaintReference();

  const complaint = await prisma.complaint.create({
    data: {
      referenceNumber,
      complainantAgencyId: user.agencyId,
      respondentAgencyId: data.respondentAgencyId || null,
      respondentName: data.respondentName || null,
      filedById: user.id,
      category: data.category,
      severity: CATEGORY_SEVERITY[data.category] ?? "MEDIUM",
      status: "SUBMITTED",
      subject: data.subject,
      description: data.description,
      incidentDate: data.incidentDate,
      requestedResolution: data.requestedResolution || null,
      isConfidential: true,
    },
  });

  await prisma.complaintUpdate.create({
    data: {
      complaintId: complaint.id,
      authorId: user.id,
      toStatus: "SUBMITTED",
      note: `Complaint filed by ${user.agency?.name ?? user.name}.`,
      isInternal: false,
    },
  });

  // Evidence uploads. A failure here must not lose the complaint itself.
  const files = formData.getAll("evidence");
  for (const file of files) {
    if (!(file instanceof File) || file.size === 0) continue;
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`complaints/${complaint.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          complaintId: complaint.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[complaints] evidence upload failed", error);
    }
  }

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "Complaint",
    entityId: complaint.id,
    entityLabel: referenceNumber,
    // The allegation is not repeated in the audit description — the audit log
    // is readable by more people than the complaint is.
    description: `${user.agency?.name ?? user.name} filed complaint ${referenceNumber} (${data.category.replace(/_/g, " ").toLowerCase()})`,
  });

  await notify({
    userIds: await resolveAudience("ADMINS_ONLY"),
    type: "COMPLAINT_UPDATE",
    title: `New complaint ${referenceNumber}`,
    body: `${data.category.replace(/_/g, " ").toLowerCase()} — awaiting acknowledgement`,
    actionUrl: `/admin/complaints/${complaint.id}`,
    entityType: "Complaint",
    entityId: complaint.id,
  });

  revalidatePath("/admin/complaints");
  revalidatePath("/portal/complaints");

  redirect(`/portal/complaints/${complaint.id}?submitted=1`);
}

const updateSchema = z.object({
  complaintId: z.string().min(1),
  note: z.string().trim().min(1, "Enter a note"),
  isInternal: z.coerce.boolean().default(false),
});

/** Adds a note to the complaint timeline, optionally internal-only. */
export async function addComplaintUpdate(
  _prev: ComplaintActionState,
  formData: FormData,
): Promise<ComplaintActionState> {
  const user = await requireAuth();

  const raw = Object.fromEntries(formData.entries());
  const parsed = updateSchema.safeParse({ ...raw, isInternal: raw.isInternal === "on" });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const complaint = await prisma.complaint.findFirst({
    where: { id: parsed.data.complaintId, deletedAt: null },
    select: {
      id: true,
      referenceNumber: true,
      status: true,
      complainantAgencyId: true,
      respondentAgencyId: true,
      assignedToId: true,
      filedById: true,
    },
  });
  if (!complaint) return { ok: false, message: "Complaint not found." };

  const role = complaintRole(user, complaint);
  if (!canRespond(role)) {
    return { ok: false, message: "You cannot post to this complaint." };
  }

  // Only the handling team can write internal notes.
  const isInternal = parsed.data.isInternal && canManageWorkflow(role);

  await prisma.complaintUpdate.create({
    data: {
      complaintId: complaint.id,
      authorId: user.id,
      note: parsed.data.note,
      isInternal,
    },
  });

  // Attachment on the response, if supplied.
  const file = formData.get("attachment");
  if (file instanceof File && file.size > 0) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`complaints/${complaint.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          complaintId: complaint.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[complaints] attachment upload failed", error);
    }
  }

  // Internal notes notify nobody outside the handling team.
  if (!isInternal) {
    await notify({
      userIds: await counterpartyUserIds(complaint, user.id),
      type: "COMPLAINT_UPDATE",
      title: `Update on complaint ${complaint.referenceNumber}`,
      body: parsed.data.note.slice(0, 160),
      actionUrl: `/portal/complaints/${complaint.id}`,
      entityType: "Complaint",
      entityId: complaint.id,
    });
  }

  revalidatePath(`/portal/complaints/${complaint.id}`);
  revalidatePath(`/admin/complaints/${complaint.id}`);

  return { ok: true, message: isInternal ? "Internal note added." : "Response posted." };
}

const transitionSchema = z.object({
  complaintId: z.string().min(1),
  toStatus: z.enum([
    "UNDER_REVIEW",
    "EVIDENCE_REQUESTED",
    "INVESTIGATION",
    "HEARING",
    "DECISION_PENDING",
    "RESOLVED",
    "DISMISSED",
    "CLOSED",
  ]),
  note: z.string().trim().min(10, "Explain the change — it goes on the record"),
  resolution: z.string().trim().optional(),
});

/**
 * Moves a complaint through its workflow.
 * Illegal jumps are rejected server-side, not merely hidden in the UI.
 */
export async function transitionComplaint(
  _prev: ComplaintActionState,
  formData: FormData,
): Promise<ComplaintActionState> {
  const user = await requireAuth();

  const parsed = transitionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const complaint = await prisma.complaint.findFirst({
    where: { id: parsed.data.complaintId, deletedAt: null },
    select: {
      id: true,
      referenceNumber: true,
      status: true,
      subject: true,
      complainantAgencyId: true,
      respondentAgencyId: true,
      assignedToId: true,
      filedById: true,
    },
  });
  if (!complaint) return { ok: false, message: "Complaint not found." };

  const role = complaintRole(user, complaint);
  if (!canManageWorkflow(role)) {
    return { ok: false, message: "You cannot change the status of this complaint." };
  }

  const { toStatus } = parsed.data;

  if (!canTransition(complaint.status, toStatus)) {
    return {
      ok: false,
      message: `A complaint cannot move from ${complaint.status.replace(/_/g, " ").toLowerCase()} to ${toStatus.replace(/_/g, " ").toLowerCase()}.`,
    };
  }

  const isFinal = toStatus === "RESOLVED" || toStatus === "DISMISSED";
  if (isFinal && !parsed.data.resolution?.trim()) {
    return {
      ok: false,
      errors: { resolution: ["A written decision is required to resolve or dismiss"] },
    };
  }

  const now = new Date();

  await prisma.$transaction([
    prisma.complaint.update({
      where: { id: complaint.id },
      data: {
        status: toStatus as ComplaintStatus,
        ...(isFinal
          ? { resolution: parsed.data.resolution, resolvedAt: now }
          : {}),
        ...(toStatus === "CLOSED" ? { closedAt: now } : {}),
      },
    }),
    prisma.complaintUpdate.create({
      data: {
        complaintId: complaint.id,
        authorId: user.id,
        fromStatus: complaint.status,
        toStatus: toStatus as ComplaintStatus,
        note: isFinal
          ? `${parsed.data.note}\n\nDecision: ${parsed.data.resolution}`
          : parsed.data.note,
        isInternal: false,
      },
    }),
  ]);

  await writeAudit({
    userId: user.id,
    action: isFinal ? "APPROVE" : "UPDATE",
    entityType: "Complaint",
    entityId: complaint.id,
    entityLabel: complaint.referenceNumber,
    description: `${user.name} moved complaint ${complaint.referenceNumber} from ${complaint.status} to ${toStatus}`,
    oldValue: { status: complaint.status },
    newValue: { status: toStatus },
  });

  await notify({
    userIds: await counterpartyUserIds(complaint, user.id),
    type: "COMPLAINT_UPDATE",
    title: `Complaint ${complaint.referenceNumber} is now ${toStatus.replace(/_/g, " ").toLowerCase()}`,
    body: parsed.data.note.slice(0, 160),
    actionUrl: `/portal/complaints/${complaint.id}`,
    entityType: "Complaint",
    entityId: complaint.id,
  });

  revalidatePath(`/portal/complaints/${complaint.id}`);
  revalidatePath(`/admin/complaints/${complaint.id}`);
  revalidatePath("/admin/complaints");

  return { ok: true, message: `Complaint moved to ${toStatus.replace(/_/g, " ").toLowerCase()}.` };
}

/** Assigns a handler. Assignment itself grants access to the complaint. */
export async function assignComplaint(
  _prev: ComplaintActionState,
  formData: FormData,
): Promise<ComplaintActionState> {
  const user = await requireAuth();

  const complaintId = String(formData.get("complaintId") ?? "");
  const assignedToId = String(formData.get("assignedToId") ?? "");

  const complaint = await prisma.complaint.findFirst({
    where: { id: complaintId, deletedAt: null },
    select: {
      id: true,
      referenceNumber: true,
      complainantAgencyId: true,
      respondentAgencyId: true,
      assignedToId: true,
    },
  });
  if (!complaint) return { ok: false, message: "Complaint not found." };

  const role = complaintRole(user, complaint);
  if (!canManageWorkflow(role)) {
    return { ok: false, message: "You cannot assign this complaint." };
  }

  const handler = assignedToId
    ? await prisma.user.findFirst({
        where: {
          id: assignedToId,
          deletedAt: null,
          status: "ACTIVE",
          systemRole: { in: ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"] },
        },
        select: { id: true, name: true },
      })
    : null;

  if (assignedToId && !handler) {
    return { ok: false, message: "That handler is not eligible." };
  }

  await prisma.complaint.update({
    where: { id: complaint.id },
    data: { assignedToId: handler?.id ?? null },
  });

  await prisma.complaintUpdate.create({
    data: {
      complaintId: complaint.id,
      authorId: user.id,
      note: handler
        ? `Assigned to ${handler.name}.`
        : "Assignment cleared.",
      isInternal: true,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "Complaint",
    entityId: complaint.id,
    entityLabel: complaint.referenceNumber,
    description: handler
      ? `${user.name} assigned complaint ${complaint.referenceNumber} to ${handler.name}`
      : `${user.name} cleared the handler on complaint ${complaint.referenceNumber}`,
  });

  if (handler && handler.id !== user.id) {
    await notify({
      userIds: [handler.id],
      type: "COMPLAINT_UPDATE",
      title: `Complaint ${complaint.referenceNumber} assigned to you`,
      actionUrl: `/admin/complaints/${complaint.id}`,
      entityType: "Complaint",
      entityId: complaint.id,
    });
  }

  revalidatePath(`/admin/complaints/${complaint.id}`);
  return { ok: true, message: handler ? `Assigned to ${handler.name}.` : "Assignment cleared." };
}

/** Owners of both party agencies, minus the person who acted. */
async function counterpartyUserIds(
  complaint: { complainantAgencyId: string | null; respondentAgencyId: string | null },
  excludeUserId: string,
): Promise<string[]> {
  const agencyIds = [
    complaint.complainantAgencyId,
    complaint.respondentAgencyId,
  ].filter((id): id is string => Boolean(id));

  if (agencyIds.length === 0) return [];

  const owners = await agencyOwnerIds(agencyIds);
  return owners.filter((id) => id !== excludeUserId);
}

// ── Queries ────────────────────────────────────────────────────────────────

export async function listComplaintsForUser(
  user: Awaited<ReturnType<typeof requireAuth>>,
  filters: { status?: string; category?: string } = {},
) {
  return prisma.complaint.findMany({
    where: {
      deletedAt: null,
      ...complaintScopeFilter(user),
      ...(filters.status ? { status: filters.status as ComplaintStatus } : {}),
      ...(filters.category
        ? { category: filters.category as never }
        : {}),
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      referenceNumber: true,
      subject: true,
      category: true,
      severity: true,
      status: true,
      createdAt: true,
      complainantAgencyId: true,
      respondentAgencyId: true,
      assignedToId: true,
      complainantAgency: { select: { id: true, name: true } },
      respondentAgency: { select: { id: true, name: true } },
      respondentName: true,
      assignedTo: { select: { name: true } },
      _count: { select: { updates: true, evidence: true } },
    },
  });
}

export async function getComplaintForUser(
  complaintId: string,
  user: Awaited<ReturnType<typeof requireAuth>>,
) {
  const complaint = await prisma.complaint.findFirst({
    where: { id: complaintId, deletedAt: null },
    include: {
      complainantAgency: { select: { id: true, name: true, membershipId: true } },
      respondentAgency: { select: { id: true, name: true, membershipId: true } },
      filedBy: { select: { name: true } },
      assignedTo: { select: { id: true, name: true } },
      evidence: {
        where: { deletedAt: null },
        select: {
          id: true,
          fileKey: true,
          fileName: true,
          fileSize: true,
          createdAt: true,
        },
      },
      updates: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, name: true, systemRole: true } } },
      },
      disciplinaryActions: {
        select: {
          id: true,
          referenceNumber: true,
          type: true,
          status: true,
          violation: true,
          effectiveFrom: true,
        },
      },
    },
  });

  if (!complaint) return null;

  const role = complaintRole(user, complaint);
  if (!canViewComplaint(role)) return null;

  return { complaint, role };
}
