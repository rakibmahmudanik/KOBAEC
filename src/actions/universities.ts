"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/session";
import { slugify } from "@/lib/utils";
import { uploadFile } from "@/lib/storage";
import { writeAudit } from "@/lib/audit";
import { fieldErrors, blankToUndefined } from "@/lib/validations";

export type UniversityActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const universitySchema = z.object({
  name: z.string().trim().min(2, "Enter the university name"),
  koreanName: z.string().trim().optional(),
  city: z.string().trim().min(2, "Enter the city"),
  website: z
    .string()
    .trim()
    .url("Enter a full URL including https://")
    .optional()
    .or(z.literal("")),
  partnerStatus: z.enum([
    "OFFICIAL_PARTNER",
    "APPLIED_THROUGH_AGENCY",
    "NOT_PARTNER",
    "BLACKLISTED",
  ]),
  description: z.string().trim().optional(),
  intakeMonths: z.string().optional(),
  applicationDeadline: z.string().trim().optional(),
  tuitionRange: z.string().trim().optional(),
  requirements: z.string().trim().optional(),
  visaType: z.string().trim().optional(),
  ieltsRequirement: z.string().trim().optional(),
  topikRequirement: z.string().trim().optional(),
  studyGapPolicy: z.string().trim().optional(),
  requiredDocuments: z.string().trim().optional(),
  applicationInstructions: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  contactPhone: z.string().trim().optional(),
  internalNotes: z.string().trim().optional(),
});

/**
 * Creates or updates a university record.
 *
 * `internalNotes` is the KOBAEC-only field — candid assessments of an
 * institution's reliability that must never reach the member-facing view. It is
 * stripped from the portal query rather than hidden in the UI.
 */
export async function saveUniversity(
  _prev: UniversityActionState,
  formData: FormData,
): Promise<UniversityActionState> {
  const user = await requirePermission("universities.manage");

  const universityId = String(formData.get("universityId") ?? "");
  const parsed = universitySchema.safeParse(Object.fromEntries(formData.entries()));

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  const intakeMonths = (data.intakeMonths ?? "")
    .split(",")
    .map((month) => month.trim())
    .filter(Boolean);

  const payload = {
    name: data.name,
    koreanName: data.koreanName || null,
    city: data.city,
    website: data.website || null,
    partnerStatus: data.partnerStatus,
    description: data.description || null,
    intakeMonths,
    applicationDeadline: data.applicationDeadline || null,
    tuitionRange: data.tuitionRange || null,
    requirements: data.requirements || null,
    visaType: data.visaType || null,
    ieltsRequirement: data.ieltsRequirement || null,
    topikRequirement: data.topikRequirement || null,
    studyGapPolicy: data.studyGapPolicy || null,
    requiredDocuments: data.requiredDocuments || null,
    applicationInstructions: data.applicationInstructions || null,
    contactPerson: data.contactPerson || null,
    contactEmail: data.contactEmail || null,
    contactPhone: data.contactPhone || null,
    internalNotes: data.internalNotes || null,
  };

  let slug: string;

  if (universityId) {
    const existing = await prisma.university.findFirst({
      where: { id: universityId, deletedAt: null },
      select: { id: true, slug: true, name: true, partnerStatus: true },
    });
    if (!existing) return { ok: false, message: "University not found." };

    await prisma.university.update({ where: { id: universityId }, data: payload });
    slug = existing.slug;

    await writeAudit({
      userId: user.id,
      action: "UPDATE",
      entityType: "University",
      entityId: universityId,
      entityLabel: data.name,
      description: `${user.name} updated the university record for ${data.name}`,
      oldValue: { partnerStatus: existing.partnerStatus },
      newValue: { partnerStatus: data.partnerStatus },
    });
  } else {
    const base = slugify(data.name);
    slug = base;
    let n = 1;
    while (
      await prisma.university.findUnique({ where: { slug }, select: { id: true } })
    ) {
      n += 1;
      slug = `${base}-${n}`;
    }

    const created = await prisma.university.create({ data: { ...payload, slug } });

    await writeAudit({
      userId: user.id,
      action: "CREATE",
      entityType: "University",
      entityId: created.id,
      entityLabel: data.name,
      description: `${user.name} added ${data.name} to the university database`,
    });
  }

  revalidatePath("/admin/universities");
  revalidatePath("/portal/universities");
  redirect(`/admin/universities/${slug}`);
}

const programSchema = z.object({
  universityId: z.string().min(1),
  name: z.string().trim().min(2, "Enter the programme name"),
  level: z.enum(["KLP", "EAP", "BACHELOR", "MASTERS", "PHD"]),
  durationMonths: z.preprocess(blankToUndefined, z.coerce.number().int().positive().optional()),
  tuitionPerYear: z.preprocess(blankToUndefined, z.coerce.number().nonnegative().optional()),
  currency: z.string().trim().default("KRW"),
  language: z.string().trim().optional(),
  requirements: z.string().trim().optional(),
});

export async function saveProgram(
  _prev: UniversityActionState,
  formData: FormData,
): Promise<UniversityActionState> {
  const user = await requirePermission("universities.manage");

  const programId = String(formData.get("programId") ?? "");
  const raw = Object.fromEntries(formData.entries());
  const parsed = programSchema.safeParse({
    ...raw,
    durationMonths: raw.durationMonths || undefined,
    tuitionPerYear: raw.tuitionPerYear || undefined,
  });

  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const data = parsed.data;

  const university = await prisma.university.findFirst({
    where: { id: data.universityId, deletedAt: null },
    select: { id: true, slug: true, name: true },
  });
  if (!university) return { ok: false, message: "University not found." };

  const payload = {
    universityId: data.universityId,
    name: data.name,
    level: data.level,
    durationMonths: data.durationMonths,
    tuitionPerYear: data.tuitionPerYear,
    currency: data.currency,
    language: data.language || null,
    requirements: data.requirements || null,
  };

  if (programId) {
    await prisma.universityProgram.update({ where: { id: programId }, data: payload });
  } else {
    await prisma.universityProgram.create({ data: payload });
  }

  await writeAudit({
    userId: user.id,
    action: programId ? "UPDATE" : "CREATE",
    entityType: "UniversityProgram",
    entityId: programId || undefined,
    entityLabel: `${university.name} — ${data.name}`,
    description: `${user.name} ${programId ? "updated" : "added"} the ${data.level} programme "${data.name}" at ${university.name}`,
  });

  revalidatePath(`/admin/universities/${university.slug}`);
  revalidatePath(`/portal/universities/${university.slug}`);

  return { ok: true, message: programId ? "Programme updated." : "Programme added." };
}

export async function toggleProgramActive(
  _prev: UniversityActionState,
  formData: FormData,
): Promise<UniversityActionState> {
  await requirePermission("universities.manage");

  const programId = String(formData.get("programId") ?? "");
  const program = await prisma.universityProgram.findUnique({
    where: { id: programId },
    select: { isActive: true, university: { select: { slug: true } } },
  });
  if (!program) return { ok: false, message: "Programme not found." };

  await prisma.universityProgram.update({
    where: { id: programId },
    data: { isActive: !program.isActive },
  });

  revalidatePath(`/admin/universities/${program.university.slug}`);
  return { ok: true, message: program.isActive ? "Programme retired." : "Programme reactivated." };
}

/** Soft delete — the record may be referenced by student registrations. */
export async function archiveUniversity(
  _prev: UniversityActionState,
  formData: FormData,
): Promise<UniversityActionState> {
  const user = await requirePermission("universities.manage");

  const universityId = String(formData.get("universityId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const university = await prisma.university.findUnique({
    where: { id: universityId },
    select: { name: true },
  });
  if (!university) return { ok: false, message: "University not found." };

  await prisma.university.update({
    where: { id: universityId },
    data: { deletedAt: new Date() },
  });

  await writeAudit({
    userId: user.id,
    action: "DELETE",
    entityType: "University",
    entityId: universityId,
    entityLabel: university.name,
    description: `${user.name} archived the university record for ${university.name}. Reason: ${reason}`,
  });

  revalidatePath("/admin/universities");
  revalidatePath("/portal/universities");
  redirect("/admin/universities");
}

export async function uploadUniversityDocument(
  _prev: UniversityActionState,
  formData: FormData,
): Promise<UniversityActionState> {
  const user = await requirePermission("universities.manage");

  const universityId = String(formData.get("universityId") ?? "");
  const file = formData.get("document");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Choose a file to upload." };
  }

  const university = await prisma.university.findFirst({
    where: { id: universityId, deletedAt: null },
    select: { id: true, slug: true, name: true },
  });
  if (!university) return { ok: false, message: "University not found." };

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const stored = await uploadFile(`universities/${universityId}`, {
      name: file.name,
      size: file.size,
      type: file.type,
      buffer,
    });

    await prisma.attachment.create({
      data: {
        universityId,
        fileKey: stored.key,
        fileName: stored.fileName,
        fileSize: stored.fileSize,
        mimeType: stored.mimeType,
        caption: String(formData.get("caption") ?? "") || null,
        uploadedById: user.id,
      },
    });
  } catch (error) {
    console.error("[universities] document upload failed", error);
    return { ok: false, message: "Upload failed. Check the file type and size." };
  }

  revalidatePath(`/admin/universities/${university.slug}`);
  revalidatePath(`/portal/universities/${university.slug}`);

  return { ok: true, message: "Document uploaded." };
}

// ── Queries ────────────────────────────────────────────────────────────────

/** Fields safe for the member-facing view — `internalNotes` is absent. */
const MEMBER_SELECT = {
  id: true,
  slug: true,
  name: true,
  koreanName: true,
  city: true,
  website: true,
  logoUrl: true,
  partnerStatus: true,
  description: true,
  intakeMonths: true,
  applicationDeadline: true,
  tuitionRange: true,
  requirements: true,
  visaType: true,
  ieltsRequirement: true,
  topikRequirement: true,
  studyGapPolicy: true,
  requiredDocuments: true,
  applicationInstructions: true,
  contactPerson: true,
  contactEmail: true,
  contactPhone: true,
} satisfies Prisma.UniversitySelect;

export async function listUniversities(filters: {
  q?: string;
  city?: string;
  partnerStatus?: string;
  level?: string;
}) {
  const where: Prisma.UniversityWhereInput = {
    deletedAt: null,
    ...(filters.city ? { city: filters.city } : {}),
    ...(filters.partnerStatus
      ? { partnerStatus: filters.partnerStatus as Prisma.EnumPartnerStatusFilter["equals"] }
      : {}),
    ...(filters.level
      ? { programs: { some: { level: filters.level as never, isActive: true } } }
      : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { koreanName: { contains: filters.q, mode: "insensitive" } },
            { city: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  return prisma.university.findMany({
    where,
    orderBy: [{ partnerStatus: "asc" }, { name: "asc" }],
    select: {
      ...MEMBER_SELECT,
      programs: {
        where: { isActive: true },
        select: { id: true, level: true },
      },
      _count: { select: { programs: true } },
    },
  });
}

/** Member view. Internal notes are never selected, so they cannot leak. */
export async function getUniversityForMember(slug: string) {
  return prisma.university.findFirst({
    where: { slug, deletedAt: null },
    select: {
      ...MEMBER_SELECT,
      programs: {
        where: { isActive: true },
        orderBy: [{ level: "asc" }, { name: "asc" }],
      },
      attachments: {
        where: { deletedAt: null },
        select: {
          id: true,
          fileKey: true,
          fileName: true,
          fileSize: true,
          caption: true,
        },
      },
    },
  });
}

/** Admin view, including internal notes. */
export async function getUniversityForAdmin(slug: string) {
  await requirePermission("universities.view");

  return prisma.university.findFirst({
    where: { slug, deletedAt: null },
    include: {
      programs: { orderBy: [{ level: "asc" }, { name: "asc" }] },
      attachments: {
        where: { deletedAt: null },
        select: {
          id: true,
          fileKey: true,
          fileName: true,
          fileSize: true,
          caption: true,
        },
      },
    },
  });
}

export async function universityFilterOptions() {
  await requireAuth();

  const cities = await prisma.university.findMany({
    where: { deletedAt: null },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });

  return { cities: cities.map((c) => c.city) };
}
