"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/session";
import { uploadFile } from "@/lib/storage";
import { getSetting } from "@/lib/settings";
import {
  generatePaymentReference,
  generateCertificateSerial,
} from "@/lib/identifiers";
import { recomputeStanding } from "@/lib/good-standing";
import { writeAudit } from "@/lib/audit";
import { notify, resolveAudience, agencyOwnerIds } from "@/lib/notifications";
import { emailTemplates } from "@/lib/email";
import { fieldErrors } from "@/lib/validations";
import { formatDate, daysUntil } from "@/lib/utils";

export type RenewalActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const renewalSchema = z.object({
  confirmDetails: z.literal("on", {
    errorMap: () => ({ message: "Confirm the agency details are current" }),
  }),
  paymentMethod: z.string().trim().min(2, "Select how the fee was paid"),
  transactionRef: z.string().trim().min(3, "Enter the transaction reference"),
  paidAt: z.coerce.date(),
  note: z.string().trim().optional(),
});

/**
 * Member-side renewal submission.
 *
 * Creates the next membership term in RENEWAL_PENDING and a payment record in
 * SUBMITTED. Neither is trusted: the term does not become ACTIVE and the fee
 * is not counted as paid until KOBAEC verifies the payment.
 */
export async function submitRenewal(
  _prev: RenewalActionState,
  formData: FormData,
): Promise<RenewalActionState> {
  const user = await requireAuth();

  if (!user.agencyId || !user.permissions.has("membership.renew")) {
    return {
      ok: false,
      message: "Only the agency owner account can submit a renewal.",
    };
  }

  const parsed = renewalSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const current = await prisma.membership.findFirst({
    where: { agencyId: user.agencyId, deletedAt: null },
    orderBy: { expiryDate: "desc" },
    select: { id: true, type: true, expiryDate: true, status: true, currency: true },
  });

  if (!current) {
    return { ok: false, message: "No membership term found for this agency." };
  }

  if (current.status === "RENEWAL_PENDING") {
    return {
      ok: false,
      message: "A renewal is already under review. The secretariat will be in touch.",
    };
  }

  const existingPending = await prisma.membership.findFirst({
    where: {
      agencyId: user.agencyId,
      deletedAt: null,
      status: "RENEWAL_PENDING",
    },
    select: { id: true },
  });
  if (existingPending) {
    return { ok: false, message: "A renewal is already under review." };
  }

  const durationMonths = await getSetting<number>("membership.durationMonths", 12);
  const feeAmount = await getSetting<number>("membership.feeAmount", 0);
  const currency = await getSetting<string>("membership.currency", current.currency);

  // The new term starts when the old one ends, not today — renewing early
  // must not shorten what the agency already paid for.
  const startDate =
    current.expiryDate > new Date() ? current.expiryDate : new Date();
  const expiryDate = new Date(startDate);
  expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

  const referenceNumber = await generatePaymentReference();

  const { membership } = await prisma.$transaction(async (tx) => {
    const created = await tx.membership.create({
      data: {
        agencyId: user.agencyId!,
        type: current.type,
        status: "RENEWAL_PENDING",
        startDate,
        expiryDate,
        feeAmount,
        currency,
        feePaid: false,
        previousMembershipId: current.id,
        notes: parsed.data.note || null,
      },
    });

    const payment = await tx.payment.create({
      data: {
        referenceNumber,
        agencyId: user.agencyId!,
        membershipId: created.id,
        type: "RENEWAL_FEE",
        status: "SUBMITTED",
        amount: feeAmount,
        currency,
        method: parsed.data.paymentMethod,
        transactionRef: parsed.data.transactionRef,
        paidAt: parsed.data.paidAt,
      },
    });

    return { membership: created, payment };
  });

  // Optional updated trade licence — a common renewal requirement.
  const file = formData.get("tradeLicense");
  if (file instanceof File && file.size > 0) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`agencies/${user.agencyId}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.agencyDocument.create({
        data: {
          agencyId: user.agencyId,
          type: "TRADE_LICENSE",
          title: "Trade licence (renewal)",
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          status: "PENDING_REVIEW",
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[renewal] trade licence upload failed", error);
    }
  }

  // Receipt of payment, if supplied.
  const receipt = formData.get("receipt");
  if (receipt instanceof File && receipt.size > 0) {
    try {
      const buffer = Buffer.from(await receipt.arrayBuffer());
      const stored = await uploadFile(`payments/${user.agencyId}`, {
        name: receipt.name,
        size: receipt.size,
        type: receipt.type,
        buffer,
      });
      await prisma.payment.update({
        where: { referenceNumber },
        data: { receiptFileKey: stored.key },
      });
    } catch (error) {
      console.error("[renewal] receipt upload failed", error);
    }
  }

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "Membership",
    entityId: membership.id,
    entityLabel: user.agency?.name,
    description: `${user.agency?.name ?? "An agency"} submitted a membership renewal for the term ${formatDate(startDate)} — ${formatDate(expiryDate)} (payment ${referenceNumber})`,
  });

  await notify({
    userIds: await resolveAudience("ADMINS_ONLY"),
    type: "RENEWAL_DUE",
    title: `Renewal submitted: ${user.agency?.name}`,
    body: `Payment reference ${referenceNumber} awaiting verification.`,
    actionUrl: `/admin/members/${user.agencyId}`,
    entityType: "Membership",
    entityId: membership.id,
  });

  revalidatePath("/portal/membership");
  revalidatePath("/portal");

  return {
    ok: true,
    message: `Renewal submitted. Payment reference ${referenceNumber}. The secretariat will verify your payment and confirm the new term.`,
  };
}

const approvalSchema = z.object({
  membershipId: z.string().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().trim().optional(),
});

/**
 * Admin verification of a renewal.
 *
 * Approving marks the payment verified, activates the new term, supersedes the
 * previous one, issues a certificate serial and recomputes standing.
 */
export async function reviewRenewal(
  _prev: RenewalActionState,
  formData: FormData,
): Promise<RenewalActionState> {
  const user = await requirePermission("membership.renewal.approve");

  const parsed = approvalSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const membership = await prisma.membership.findFirst({
    where: { id: parsed.data.membershipId, deletedAt: null },
    select: {
      id: true,
      agencyId: true,
      status: true,
      startDate: true,
      expiryDate: true,
      previousMembershipId: true,
      agency: { select: { id: true, name: true, membershipId: true, ownerId: true } },
      payments: {
        where: { status: { in: ["SUBMITTED", "PENDING"] } },
        select: { id: true, referenceNumber: true },
      },
    },
  });

  if (!membership) return { ok: false, message: "Renewal not found." };
  if (membership.status !== "RENEWAL_PENDING") {
    return { ok: false, message: "This renewal has already been decided." };
  }

  if (parsed.data.decision === "REJECT") {
    if (!parsed.data.note?.trim()) {
      return { ok: false, errors: { note: ["A reason is required when rejecting"] } };
    }

    await prisma.$transaction([
      prisma.membership.update({
        where: { id: membership.id },
        data: { status: "EXPIRED", notes: parsed.data.note },
      }),
      prisma.payment.updateMany({
        where: { membershipId: membership.id },
        data: { status: "REJECTED", note: parsed.data.note, verifiedById: user.id },
      }),
    ]);

    await writeAudit({
      userId: user.id,
      action: "REJECT",
      entityType: "Membership",
      entityId: membership.id,
      entityLabel: membership.agency.name,
      description: `${user.name} rejected the renewal for ${membership.agency.name}. Reason: ${parsed.data.note}`,
    });

    if (membership.agency.ownerId) {
      await notify({
        userIds: [membership.agency.ownerId],
        type: "RENEWAL_DUE",
        title: "Renewal not accepted",
        body: parsed.data.note,
        actionUrl: "/portal/membership",
        entityType: "Membership",
        entityId: membership.id,
      });
    }

    revalidatePath(`/admin/members/${membership.agencyId}`);
    revalidatePath("/portal/membership");

    return { ok: true, message: "Renewal rejected and the member notified." };
  }

  // ── Approve ─────────────────────────────────────────────────────────────
  const certificateSerial = await generateCertificateSerial();

  await prisma.$transaction([
    prisma.payment.updateMany({
      where: { membershipId: membership.id },
      data: { status: "VERIFIED", verifiedById: user.id, verifiedAt: new Date() },
    }),
    prisma.membership.update({
      where: { id: membership.id },
      data: {
        status: "ACTIVE",
        feePaid: true,
        certificateSerial,
        certificateIssuedAt: new Date(),
        notes: parsed.data.note || null,
      },
    }),
    // The superseded term is closed out rather than left dangling ACTIVE.
    ...(membership.previousMembershipId
      ? [
          prisma.membership.update({
            where: { id: membership.previousMembershipId },
            data: { status: "EXPIRED" },
          }),
        ]
      : []),
    prisma.agency.update({
      where: { id: membership.agencyId },
      data: { status: "ACTIVE" },
    }),
  ]);

  await recomputeStanding(membership.agencyId);

  await writeAudit({
    userId: user.id,
    action: "APPROVE",
    entityType: "Membership",
    entityId: membership.id,
    entityLabel: membership.agency.name,
    description: `${user.name} approved the renewal for ${membership.agency.name} (${membership.agency.membershipId}); term runs to ${formatDate(membership.expiryDate)}`,
    newValue: {
      status: "ACTIVE",
      expiryDate: membership.expiryDate.toISOString(),
      certificateSerial,
    },
  });

  if (membership.agency.ownerId) {
    await notify({
      userIds: [membership.agency.ownerId],
      type: "MEMBERSHIP_APPROVED",
      title: "Membership renewed",
      body: `Your membership is confirmed to ${formatDate(membership.expiryDate)}. A new certificate is available.`,
      actionUrl: "/portal/membership",
      entityType: "Membership",
      entityId: membership.id,
    });
  }

  revalidateTag("members");
  revalidatePath(`/admin/members/${membership.agencyId}`);
  revalidatePath("/portal/membership");
  revalidatePath("/members");

  return {
    ok: true,
    message: `Renewal approved. ${membership.agency.name} is active to ${formatDate(membership.expiryDate)}.`,
  };
}

/**
 * Sends renewal reminders at the configured intervals.
 * Intended for a daily cron route; safe to run more than once a day because
 * it only fires on exact day-count matches.
 */
export async function sendRenewalReminders(): Promise<{
  checked: number;
  sent: number;
}> {
  const reminderDays = await getSetting<number[]>(
    "membership.renewalReminderDays",
    [60, 30, 14, 7, 1],
  );

  const horizon = new Date();
  horizon.setDate(horizon.getDate() + Math.max(...reminderDays));

  const memberships = await prisma.membership.findMany({
    where: {
      deletedAt: null,
      status: { in: ["ACTIVE", "RENEWAL_DUE"] },
      expiryDate: { gte: new Date(), lte: horizon },
    },
    select: {
      id: true,
      expiryDate: true,
      agencyId: true,
      agency: { select: { name: true, ownerId: true } },
    },
  });

  let sent = 0;

  for (const membership of memberships) {
    const days = daysUntil(membership.expiryDate);
    if (days === null || !reminderDays.includes(days)) continue;

    if (days <= 30) {
      await prisma.membership.update({
        where: { id: membership.id },
        data: { status: "RENEWAL_DUE" },
      });
    }

    const owners = await agencyOwnerIds([membership.agencyId]);
    if (owners.length === 0) continue;

    const template = emailTemplates.renewalReminder(
      membership.agency.name,
      days,
      formatDate(membership.expiryDate),
    );

    await notify({
      userIds: owners,
      type: "RENEWAL_DUE",
      title: `Membership expires in ${days} days`,
      body: `Renew before ${formatDate(membership.expiryDate)} to keep portal access and your directory listing.`,
      actionUrl: "/portal/membership",
      entityType: "Membership",
      entityId: membership.id,
      email: { subject: template.subject, html: template.html },
    });

    sent += 1;
  }

  return { checked: memberships.length, sent };
}

/** Marks lapsed memberships expired. Intended for the same daily cron. */
export async function expireLapsedMemberships(): Promise<number> {
  const gracePeriodDays = await getSetting<number>("membership.gracePeriodDays", 30);

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - gracePeriodDays);

  const lapsed = await prisma.membership.findMany({
    where: {
      deletedAt: null,
      status: { in: ["ACTIVE", "RENEWAL_DUE"] },
      expiryDate: { lt: cutoff },
    },
    select: { id: true, agencyId: true, agency: { select: { name: true } } },
  });

  for (const membership of lapsed) {
    await prisma.$transaction([
      prisma.membership.update({
        where: { id: membership.id },
        data: { status: "EXPIRED" },
      }),
      prisma.agency.update({
        where: { id: membership.agencyId },
        data: { status: "EXPIRED" },
      }),
    ]);

    await recomputeStanding(membership.agencyId);

    await writeAudit({
      userId: null,
      action: "UPDATE",
      entityType: "Membership",
      entityId: membership.id,
      entityLabel: membership.agency.name,
      description: `Membership for ${membership.agency.name} expired automatically after the ${gracePeriodDays}-day grace period`,
    });
  }

  return lapsed.length;
}
