"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { DisciplinaryActionType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/session";
import { generateDisciplinaryReference, generateAppealReference } from "@/lib/identifiers";
import { uploadFile } from "@/lib/storage";
import { writeAudit } from "@/lib/audit";
import { recomputeStanding } from "@/lib/good-standing";
import { notify, resolveAudience, agencyOwnerIds } from "@/lib/notifications";
import { sendEmail, emailTemplates } from "@/lib/email";
import { fieldErrors, blankToUndefined } from "@/lib/validations";
import { formatDate } from "@/lib/utils";

export type DisciplinaryActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

/**
 * Appeal windows by sanction severity. A notice is a record, not a penalty, so
 * it carries no appeal right; the heavier the sanction, the longer the window.
 */
const APPEAL_WINDOW_DAYS: Record<DisciplinaryActionType, number | null> = {
  NOTICE: null,
  FIRST_WARNING: 14,
  FINAL_WARNING: 21,
  TEMPORARY_SUSPENSION: 21,
  MEMBERSHIP_TERMINATION: 30,
};

/** Sanctions that change the agency's operating status the moment they land. */
const STATUS_CHANGING: DisciplinaryActionType[] = [
  "TEMPORARY_SUSPENSION",
  "MEMBERSHIP_TERMINATION",
];

const actionSchema = z.object({
  agencyId: z.string().min(1, "Select the agency"),
  complaintId: z.string().optional(),
  type: z.enum([
    "NOTICE",
    "FIRST_WARNING",
    "FINAL_WARNING",
    "TEMPORARY_SUSPENSION",
    "MEMBERSHIP_TERMINATION",
  ]),
  violation: z.string().trim().min(5, "State the violation"),
  relatedPolicyId: z.string().optional(),
  description: z
    .string()
    .trim()
    .min(50, "Set out the findings in enough detail to stand on appeal"),
  decision: z.string().trim().min(20, "State the decision and its effect"),
  effectiveFrom: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  effectiveUntil: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  confirm: z.literal("on", {
    errorMap: () => ({ message: "Confirm you are authorised to issue this sanction" }),
  }),
});

/**
 * Issues a disciplinary action.
 *
 * Suspension and termination cascade immediately: the agency status changes,
 * the public directory and verification page reflect it on the next request,
 * and standing is recomputed. The record itself is permanent — closing the
 * originating complaint never removes it.
 */
export async function issueDisciplinaryAction(
  _prev: DisciplinaryActionState,
  formData: FormData,
): Promise<DisciplinaryActionState> {
  const user = await requirePermission("disciplinary.issue");

  const raw = Object.fromEntries(formData.entries());
  const parsed = actionSchema.safeParse({
    ...raw,
    effectiveFrom: raw.effectiveFrom || undefined,
    effectiveUntil: raw.effectiveUntil || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  const agency = await prisma.agency.findFirst({
    where: { id: data.agencyId, deletedAt: null },
    select: {
      id: true,
      name: true,
      membershipId: true,
      status: true,
      ownerId: true,
      email: true,
    },
  });
  if (!agency) return { ok: false, message: "Agency not found." };

  if (agency.status === "TERMINATED") {
    return {
      ok: false,
      message: "This membership is already terminated; no further sanction applies.",
    };
  }

  if (data.type === "TEMPORARY_SUSPENSION" && !data.effectiveUntil) {
    return {
      ok: false,
      errors: { effectiveUntil: ["A temporary suspension must have an end date"] },
    };
  }

  const effectiveFrom = data.effectiveFrom ?? new Date();
  const appealWindow = APPEAL_WINDOW_DAYS[data.type];
  const appealDeadline = appealWindow
    ? new Date(effectiveFrom.getTime() + appealWindow * 24 * 60 * 60 * 1000)
    : null;

  const referenceNumber = await generateDisciplinaryReference();

  const action = await prisma.$transaction(async (tx) => {
    const created = await tx.disciplinaryAction.create({
      data: {
        referenceNumber,
        agencyId: agency.id,
        complaintId: data.complaintId || null,
        issuedById: user.id,
        type: data.type,
        status: "ACTIVE",
        violation: data.violation,
        relatedPolicyId: data.relatedPolicyId || null,
        description: data.description,
        decision: data.decision,
        effectiveFrom,
        effectiveUntil: data.effectiveUntil,
        appealDeadline,
      },
    });

    // Status-changing sanctions take effect at once.
    if (STATUS_CHANGING.includes(data.type)) {
      const newStatus =
        data.type === "MEMBERSHIP_TERMINATION" ? "TERMINATED" : "SUSPENDED";

      await tx.agency.update({
        where: { id: agency.id },
        data: {
          status: newStatus,
          ...(newStatus === "TERMINATED" ? { isPubliclyListed: false } : {}),
        },
      });

      await tx.membership.updateMany({
        where: { agencyId: agency.id, deletedAt: null, status: "ACTIVE" },
        data: { status: newStatus === "TERMINATED" ? "TERMINATED" : "SUSPENDED" },
      });

      // Terminated members lose portal access; suspended members keep read
      // access so they can see the reason and lodge an appeal.
      if (newStatus === "TERMINATED") {
        await tx.user.updateMany({
          where: { agencyId: agency.id, deletedAt: null },
          data: { status: "DISABLED" },
        });
      }
    }

    return created;
  });

  // Supporting evidence for the decision.
  const files = formData.getAll("evidence");
  for (const file of files) {
    if (!(file instanceof File) || file.size === 0) continue;
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`disciplinary/${action.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          disciplinaryActionId: action.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[disciplinary] evidence upload failed", error);
    }
  }

  await recomputeStanding(agency.id);

  await writeAudit({
    userId: user.id,
    action: data.type === "MEMBERSHIP_TERMINATION" ? "TERMINATE" : "SUSPEND",
    entityType: "DisciplinaryAction",
    entityId: action.id,
    entityLabel: `${referenceNumber} — ${agency.name}`,
    description: `${user.name} issued a ${data.type.replace(/_/g, " ").toLowerCase()} to ${agency.name} (${agency.membershipId}). Violation: ${data.violation}`,
    newValue: {
      type: data.type,
      violation: data.violation,
      effectiveFrom: effectiveFrom.toISOString(),
      appealDeadline: appealDeadline?.toISOString() ?? null,
    },
  });

  if (agency.ownerId) {
    await notify({
      userIds: [agency.ownerId],
      type: "WARNING_ISSUED",
      title: `Disciplinary notice ${referenceNumber}`,
      body: `${data.type.replace(/_/g, " ").toLowerCase()} — ${data.violation}`,
      actionUrl: "/portal/compliance",
      entityType: "DisciplinaryAction",
      entityId: action.id,
    });
  }

  const template = emailTemplates.warningIssued(agency.name, data.type, referenceNumber);
  void sendEmail({
    to: agency.email,
    subject: template.subject,
    html: template.html,
  });

  // The executive committee is told about sanctions at the top of the scale.
  if (STATUS_CHANGING.includes(data.type)) {
    await notify({
      userIds: await resolveAudience("EXECUTIVE_ONLY"),
      type: "WARNING_ISSUED",
      title: `${agency.name} ${data.type === "MEMBERSHIP_TERMINATION" ? "terminated" : "suspended"}`,
      body: data.violation,
      actionUrl: `/admin/disciplinary/${action.id}`,
      entityType: "DisciplinaryAction",
      entityId: action.id,
    });
  }

  revalidateTag("members");
  revalidatePath("/admin/disciplinary");
  revalidatePath(`/admin/members/${agency.id}`);
  revalidatePath("/members");
  revalidatePath("/verify");

  redirect(`/admin/disciplinary/${action.id}`);
}

const appealSchema = z.object({
  disciplinaryActionId: z.string().min(1),
  grounds: z
    .string()
    .trim()
    .min(100, "Set out your grounds fully — this is your one opportunity"),
  confirm: z.literal("on", {
    errorMap: () => ({ message: "Confirm the declaration before submitting" }),
  }),
});

/**
 * Member-side appeal against a disciplinary action.
 *
 * Permitted grounds are procedural unfairness, new evidence, or a
 * disproportionate sanction — not simple disagreement. Lodging an appeal moves
 * the action to APPEALED but does not suspend its effect.
 */
export async function submitAppeal(
  _prev: DisciplinaryActionState,
  formData: FormData,
): Promise<DisciplinaryActionState> {
  const user = await requireAuth();

  if (!user.permissions.has("appeals.submit") || !user.agencyId) {
    return {
      ok: false,
      message: "Only the agency owner account can lodge an appeal.",
    };
  }

  const parsed = appealSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const action = await prisma.disciplinaryAction.findFirst({
    where: { id: parsed.data.disciplinaryActionId },
    select: {
      id: true,
      referenceNumber: true,
      agencyId: true,
      type: true,
      status: true,
      appealDeadline: true,
      agency: { select: { name: true } },
    },
  });
  if (!action) return { ok: false, message: "Disciplinary action not found." };

  if (action.agencyId !== user.agencyId) {
    return { ok: false, message: "This action does not concern your agency." };
  }

  if (!action.appealDeadline) {
    return { ok: false, message: "This action carries no right of appeal." };
  }

  if (action.appealDeadline < new Date()) {
    return {
      ok: false,
      message: `The appeal deadline passed on ${formatDate(action.appealDeadline)}.`,
    };
  }

  const existing = await prisma.appeal.findFirst({
    where: {
      disciplinaryActionId: action.id,
      status: { notIn: ["REJECTED", "CLOSED"] },
    },
    select: { id: true, referenceNumber: true },
  });
  if (existing) {
    return {
      ok: false,
      message: `An appeal is already under consideration (${existing.referenceNumber}).`,
    };
  }

  const referenceNumber = await generateAppealReference();

  const appeal = await prisma.$transaction(async (tx) => {
    const created = await tx.appeal.create({
      data: {
        referenceNumber,
        disciplinaryActionId: action.id,
        agencyId: user.agencyId!,
        submittedById: user.id,
        status: "SUBMITTED",
        grounds: parsed.data.grounds,
      },
    });

    await tx.disciplinaryAction.update({
      where: { id: action.id },
      data: { status: "APPEALED" },
    });

    return created;
  });

  const files = formData.getAll("documents");
  for (const file of files) {
    if (!(file instanceof File) || file.size === 0) continue;
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`appeals/${appeal.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          appealId: appeal.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[appeals] document upload failed", error);
    }
  }

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "Appeal",
    entityId: appeal.id,
    entityLabel: referenceNumber,
    description: `${action.agency.name} lodged appeal ${referenceNumber} against ${action.referenceNumber}`,
  });

  await notify({
    userIds: await resolveAudience("EXECUTIVE_ONLY"),
    type: "COMPLAINT_UPDATE",
    title: `Appeal lodged: ${referenceNumber}`,
    body: `${action.agency.name} is appealing ${action.type.replace(/_/g, " ").toLowerCase()} ${action.referenceNumber}.`,
    actionUrl: `/admin/disciplinary/${action.id}`,
    entityType: "Appeal",
    entityId: appeal.id,
  });

  revalidatePath("/portal/compliance");
  revalidatePath(`/admin/disciplinary/${action.id}`);

  return {
    ok: true,
    message: `Appeal ${referenceNumber} lodged. The executive committee will consider it and you will be notified of the outcome.`,
  };
}

const appealDecisionSchema = z.object({
  appealId: z.string().min(1),
  status: z.enum(["UNDER_REVIEW", "HEARING_SCHEDULED", "APPROVED", "REJECTED", "CLOSED"]),
  decision: z.string().trim().optional(),
  hearingScheduledAt: z.preprocess(blankToUndefined, z.coerce.date().optional()),
});

/**
 * Decides an appeal.
 *
 * Upholding it overturns the sanction and, for a suspension, restores the
 * agency. The original action is marked OVERTURNED rather than deleted — the
 * fact that it was issued and then overturned is itself part of the record.
 */
export async function decideAppeal(
  _prev: DisciplinaryActionState,
  formData: FormData,
): Promise<DisciplinaryActionState> {
  const user = await requirePermission("appeals.decide");

  const raw = Object.fromEntries(formData.entries());
  const parsed = appealDecisionSchema.safeParse({
    ...raw,
    hearingScheduledAt: raw.hearingScheduledAt || undefined,
  });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const appeal = await prisma.appeal.findFirst({
    where: { id: parsed.data.appealId },
    select: {
      id: true,
      referenceNumber: true,
      status: true,
      agencyId: true,
      agency: { select: { name: true, ownerId: true } },
      disciplinaryAction: {
        select: { id: true, referenceNumber: true, type: true, status: true },
      },
    },
  });
  if (!appeal) return { ok: false, message: "Appeal not found." };

  const { status } = parsed.data;
  const isFinal = status === "APPROVED" || status === "REJECTED";

  if (isFinal && !parsed.data.decision?.trim()) {
    return {
      ok: false,
      errors: { decision: ["A reasoned decision is required to approve or reject"] },
    };
  }

  if (status === "HEARING_SCHEDULED" && !parsed.data.hearingScheduledAt) {
    return {
      ok: false,
      errors: { hearingScheduledAt: ["Give the hearing date"] },
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.appeal.update({
      where: { id: appeal.id },
      data: {
        status,
        decision: parsed.data.decision || null,
        hearingScheduledAt: parsed.data.hearingScheduledAt,
        ...(isFinal ? { decidedById: user.id, decidedAt: new Date() } : {}),
      },
    });

    if (status === "APPROVED") {
      // The sanction is overturned, not erased.
      await tx.disciplinaryAction.update({
        where: { id: appeal.disciplinaryAction.id },
        data: { status: "OVERTURNED" },
      });

      // Restore the agency where the overturned sanction had suspended it.
      if (appeal.disciplinaryAction.type === "TEMPORARY_SUSPENSION") {
        await tx.agency.update({
          where: { id: appeal.agencyId },
          data: { status: "ACTIVE" },
        });
        await tx.membership.updateMany({
          where: { agencyId: appeal.agencyId, deletedAt: null, status: "SUSPENDED" },
          data: { status: "ACTIVE" },
        });
      }

      if (appeal.disciplinaryAction.type === "MEMBERSHIP_TERMINATION") {
        await tx.agency.update({
          where: { id: appeal.agencyId },
          data: { status: "ACTIVE", isPubliclyListed: true },
        });
        await tx.membership.updateMany({
          where: { agencyId: appeal.agencyId, deletedAt: null, status: "TERMINATED" },
          data: { status: "ACTIVE" },
        });
        await tx.user.updateMany({
          where: { agencyId: appeal.agencyId, deletedAt: null, status: "DISABLED" },
          data: { status: "ACTIVE" },
        });
      }
    }

    if (status === "REJECTED") {
      // The original sanction stands.
      await tx.disciplinaryAction.update({
        where: { id: appeal.disciplinaryAction.id },
        data: { status: "ACTIVE" },
      });
    }
  });

  await recomputeStanding(appeal.agencyId);

  await writeAudit({
    userId: user.id,
    action: status === "APPROVED" ? "REINSTATE" : "UPDATE",
    entityType: "Appeal",
    entityId: appeal.id,
    entityLabel: appeal.referenceNumber,
    description: `${user.name} moved appeal ${appeal.referenceNumber} (against ${appeal.disciplinaryAction.referenceNumber}) to ${status}${
      parsed.data.decision ? `. Decision: ${parsed.data.decision}` : ""
    }`,
    oldValue: { status: appeal.status },
    newValue: { status },
  });

  if (appeal.agency.ownerId) {
    await notify({
      userIds: [appeal.agency.ownerId],
      type: "COMPLAINT_UPDATE",
      title: `Appeal ${appeal.referenceNumber}: ${status.replace(/_/g, " ").toLowerCase()}`,
      body: parsed.data.decision?.slice(0, 200),
      actionUrl: "/portal/compliance",
      entityType: "Appeal",
      entityId: appeal.id,
    });
  }

  revalidateTag("members");
  revalidatePath("/portal/compliance");
  revalidatePath(`/admin/disciplinary/${appeal.disciplinaryAction.id}`);
  revalidatePath("/admin/disciplinary");
  revalidatePath("/members");

  return {
    ok: true,
    message:
      status === "APPROVED"
        ? "Appeal upheld. The sanction is marked overturned and the agency restored."
        : `Appeal moved to ${status.replace(/_/g, " ").toLowerCase()}.`,
  };
}

/**
 * Expires served sanctions whose end date has passed.
 * Intended for the daily cron alongside the renewal jobs.
 */
export async function expireServedSanctions(): Promise<number> {
  const due = await prisma.disciplinaryAction.findMany({
    where: {
      status: "ACTIVE",
      type: "TEMPORARY_SUSPENSION",
      effectiveUntil: { lt: new Date() },
    },
    select: {
      id: true,
      referenceNumber: true,
      agencyId: true,
      agency: { select: { name: true, status: true } },
    },
  });

  for (const action of due) {
    await prisma.$transaction([
      prisma.disciplinaryAction.update({
        where: { id: action.id },
        data: { status: "SERVED" },
      }),
      prisma.agency.updateMany({
        where: { id: action.agencyId, status: "SUSPENDED" },
        data: { status: "ACTIVE" },
      }),
      prisma.membership.updateMany({
        where: { agencyId: action.agencyId, deletedAt: null, status: "SUSPENDED" },
        data: { status: "ACTIVE" },
      }),
    ]);

    await recomputeStanding(action.agencyId);

    await writeAudit({
      userId: null,
      action: "REINSTATE",
      entityType: "DisciplinaryAction",
      entityId: action.id,
      entityLabel: action.referenceNumber,
      description: `Temporary suspension ${action.referenceNumber} on ${action.agency.name} completed its term; membership reinstated automatically`,
    });

    const owners = await agencyOwnerIds([action.agencyId]);
    await notify({
      userIds: owners,
      type: "WARNING_ISSUED",
      title: "Suspension period completed",
      body: "Your membership has been reinstated. Good standing is recomputed from the compliance checks.",
      actionUrl: "/portal/compliance",
      entityType: "DisciplinaryAction",
      entityId: action.id,
    });
  }

  return due.length;
}
