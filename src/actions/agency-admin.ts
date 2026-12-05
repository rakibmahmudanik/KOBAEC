"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { writeAudit, diffFields } from "@/lib/audit";
import { recomputeStanding } from "@/lib/good-standing";
import { fieldErrors, blankToUndefined } from "@/lib/validations";

export type AgencyAdminState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const bdPhone = z
  .string()
  .trim()
  .regex(/^(\+?880|0)1[3-9]\d{8}$/, "Enter a valid Bangladeshi mobile number");

const optionalUrl = z
  .string()
  .trim()
  .url("Enter a full URL including https://")
  .optional()
  .or(z.literal(""));

/**
 * Registration data an agency cannot change about itself.
 *
 * The member portal deliberately locks these — they were verified during the
 * application, and letting an agency silently rewrite its own trade licence
 * number would defeat the point of verifying it. Corrections go through
 * KOBAEC, and every change is diffed into the audit log.
 */
const agencyAdminSchema = z.object({
  agencyId: z.string().min(1),

  name: z.string().trim().min(2, "Enter the trading name"),
  legalName: z.string().trim().min(2, "Enter the registered legal name"),
  yearEstablished: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1971).max(new Date().getFullYear()).optional(),
  ),
  tradeLicenseNo: z.string().trim().optional(),
  tinNumber: z.string().trim().optional(),
  companyRegNo: z.string().trim().optional(),
  binNumber: z.string().trim().optional(),

  officeAddress: z.string().trim().min(10, "Enter the full office address"),
  city: z.string().trim().min(2, "Enter the city"),
  district: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  phone: bdPhone,
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  website: optionalUrl,
  facebookUrl: optionalUrl,

  ownerName: z.string().trim().min(2, "Enter the owner's name"),
  ownerNid: z.string().trim().optional(),
  ownerPassport: z.string().trim().optional(),
  ownerPhone: bdPhone,
  ownerEmail: z.string().trim().toLowerCase().email("Enter a valid email address"),

  isPubliclyListed: z.coerce.boolean().default(true),
  internalNotes: z.string().trim().optional(),
  reason: z
    .string()
    .trim()
    .min(10, "Say why the record is being corrected — it goes in the audit log"),
});

export async function updateAgencyDetails(
  _prev: AgencyAdminState,
  formData: FormData,
): Promise<AgencyAdminState> {
  const actor = await requirePermission("members.edit");

  const raw = Object.fromEntries(formData.entries());
  const parsed = agencyAdminSchema.safeParse({
    ...raw,
    isPubliclyListed: raw.isPubliclyListed === "on",
    yearEstablished: raw.yearEstablished || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const { agencyId, reason, ...data } = parsed.data;

  const before = await prisma.agency.findFirst({
    where: { id: agencyId, deletedAt: null },
    select: {
      name: true,
      legalName: true,
      yearEstablished: true,
      tradeLicenseNo: true,
      tinNumber: true,
      companyRegNo: true,
      binNumber: true,
      officeAddress: true,
      city: true,
      district: true,
      postalCode: true,
      phone: true,
      email: true,
      website: true,
      facebookUrl: true,
      ownerName: true,
      ownerNid: true,
      ownerPassport: true,
      ownerPhone: true,
      ownerEmail: true,
      isPubliclyListed: true,
      internalNotes: true,
      membershipId: true,
      ownerId: true,
    },
  });

  if (!before) return { ok: false, message: "Agency not found." };

  // Changing the owner email here would orphan the portal login, so it is
  // only accepted when it still matches the linked account.
  if (before.ownerId && data.ownerEmail !== before.ownerEmail) {
    const ownerAccount = await prisma.user.findUnique({
      where: { id: before.ownerId },
      select: { email: true },
    });
    if (ownerAccount && ownerAccount.email !== data.ownerEmail) {
      return {
        ok: false,
        errors: {
          ownerEmail: [
            `The owner's portal login is ${ownerAccount.email}. Change the account email from Users & roles first, or this record will disagree with the login.`,
          ],
        },
      };
    }
  }

  await prisma.agency.update({
    where: { id: agencyId },
    data: {
      ...data,
      yearEstablished: data.yearEstablished ?? null,
      tradeLicenseNo: data.tradeLicenseNo || null,
      tinNumber: data.tinNumber || null,
      companyRegNo: data.companyRegNo || null,
      binNumber: data.binNumber || null,
      district: data.district || null,
      postalCode: data.postalCode || null,
      website: data.website || null,
      facebookUrl: data.facebookUrl || null,
      ownerNid: data.ownerNid || null,
      ownerPassport: data.ownerPassport || null,
      internalNotes: data.internalNotes || null,
    },
  });

  const { oldValue, newValue } = diffFields(before, data, [
    "name",
    "legalName",
    "tradeLicenseNo",
    "tinNumber",
    "companyRegNo",
    "officeAddress",
    "city",
    "phone",
    "email",
    "ownerName",
    "ownerPhone",
    "ownerEmail",
    "isPubliclyListed",
  ]);

  const changedFields = Object.keys(newValue);

  if (changedFields.length > 0) {
    await writeAudit({
      userId: actor.id,
      action: "UPDATE",
      entityType: "Agency",
      entityId: agencyId,
      entityLabel: before.name,
      description: `${actor.name} corrected ${changedFields.length} field(s) on ${before.name} (${before.membershipId}): ${changedFields.join(", ")}. Reason: ${reason}`,
      oldValue,
      newValue: { ...newValue, reason },
    });
  }

  revalidateTag("members");
  revalidatePath(`/admin/members/${agencyId}`);
  revalidatePath("/admin/members");
  revalidatePath("/members");

  return {
    ok: true,
    message:
      changedFields.length === 0
        ? "No changes to save."
        : `Updated ${changedFields.length} field(s) and recorded the reason in the audit log.`,
  };
}

/** Marks an agency document verified, rejected or expired. */
export async function reviewAgencyDocument(
  _prev: AgencyAdminState,
  formData: FormData,
): Promise<AgencyAdminState> {
  const actor = await requirePermission("members.edit");

  const documentId = String(formData.get("documentId") ?? "");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("reviewNote") ?? "").trim();
  const expiryDate = String(formData.get("expiryDate") ?? "");

  if (!["VERIFIED", "REJECTED", "EXPIRED", "PENDING_REVIEW"].includes(status)) {
    return { ok: false, message: "Unknown document status." };
  }

  if (status === "REJECTED" && note.length < 10) {
    return {
      ok: false,
      errors: { reviewNote: ["Say what is wrong with it — the member sees this"] },
    };
  }

  const document = await prisma.agencyDocument.findFirst({
    where: { id: documentId, deletedAt: null },
    select: {
      id: true,
      type: true,
      status: true,
      agencyId: true,
      agency: { select: { name: true } },
    },
  });
  if (!document?.agencyId) return { ok: false, message: "Document not found." };

  await prisma.agencyDocument.update({
    where: { id: documentId },
    data: {
      status: status as never,
      reviewNote: note || null,
      reviewedById: actor.id,
      reviewedAt: new Date(),
      ...(expiryDate ? { expiryDate: new Date(expiryDate) } : {}),
    },
  });

  // Document validity feeds good standing, so recompute rather than leaving
  // the member's compliance page stale until the nightly job.
  await recomputeStanding(document.agencyId);

  await writeAudit({
    userId: actor.id,
    action: "UPDATE",
    entityType: "AgencyDocument",
    entityId: documentId,
    entityLabel: `${document.agency?.name} — ${document.type}`,
    description: `${actor.name} marked ${document.type.replace(/_/g, " ").toLowerCase()} for ${document.agency?.name} as ${status.replace(/_/g, " ").toLowerCase()}${note ? `. Note: ${note}` : ""}`,
    oldValue: { status: document.status },
    newValue: { status },
  });

  revalidatePath(`/admin/members/${document.agencyId}`);
  revalidatePath("/portal/compliance");

  return { ok: true, message: `Document marked ${status.replace(/_/g, " ").toLowerCase()}.` };
}
