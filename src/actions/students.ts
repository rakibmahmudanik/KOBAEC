"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";
import { notify, resolveAudience } from "@/lib/notifications";
import { fieldErrors, blankToUndefined } from "@/lib/validations";

export type StudentActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  /** Set when the passport matches a registration held by another agency. */
  duplicateWarning?: boolean;
};

/**
 * ─────────────────────────────────────────────────────────────────────────
 * Student registration
 * ─────────────────────────────────────────────────────────────────────────
 * Purpose: let KOBAEC detect the same student being processed by two member
 * agencies at once — the root of most poaching and transfer disputes.
 *
 * The hard constraint: detecting a duplicate must NOT tell either agency who
 * the other one is. A member agency's client list is commercially sensitive,
 * and a "duplicate" lookup that named the other agency would turn this
 * feature into a competitor-intelligence tool.
 *
 * So the member-facing result is deliberately uninformative: it confirms a
 * possible prior registration exists and directs the agency to KOBAEC. Only
 * the secretariat can see both sides.
 *
 * The whole module is gated behind the `features.studentRegistration` setting
 * and is off by default.
 */

const registrationSchema = z.object({
  passportNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "Enter the full passport number")
    .max(20, "That does not look like a passport number")
    .regex(/^[A-Z0-9]+$/, "Passport numbers are letters and digits only"),
  fullName: z.string().trim().min(3, "Enter the student's full name as on the passport"),
  dateOfBirth: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  phone: z.string().trim().optional(),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  universityName: z.string().trim().optional(),
  programName: z.string().trim().optional(),
  intake: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  confirm: z.literal("on", {
    errorMap: () => ({ message: "Confirm the declaration before registering" }),
  }),
});

async function assertFeatureEnabled(): Promise<boolean> {
  return getSetting<boolean>("features.studentRegistration", false);
}

export async function isStudentRegistrationEnabled(): Promise<boolean> {
  return assertFeatureEnabled();
}

/**
 * Registers a student against the calling agency.
 *
 * Passport number is the identity key. If it already exists, the canonical
 * Student row is reused and a second StudentRegistration is created, flagged as
 * a duplicate for the secretariat to resolve.
 */
export async function registerStudent(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  const user = await requireAuth();

  if (!(await assertFeatureEnabled())) {
    return {
      ok: false,
      message: "Student registration is not enabled for this association.",
    };
  }

  if (!user.agencyId) {
    return { ok: false, message: "Only member agency accounts can register students." };
  }

  const parsed = registrationSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  const existingStudent = await prisma.student.findFirst({
    where: { passportNumber: data.passportNumber, deletedAt: null },
    select: {
      id: true,
      registrations: {
        where: { deletedAt: null },
        select: { agencyId: true },
      },
    },
  });

  // Already registered by this same agency — that is an update, not a conflict.
  const ownRegistration = existingStudent?.registrations.find(
    (r) => r.agencyId === user.agencyId,
  );
  if (ownRegistration) {
    return {
      ok: false,
      message:
        "Your agency has already registered this passport number. Open the existing registration to update it.",
    };
  }

  const heldByOthers = (existingStudent?.registrations ?? []).filter(
    (r) => r.agencyId !== user.agencyId,
  );
  const isDuplicate = heldByOthers.length > 0;

  const student =
    existingStudent ??
    (await prisma.student.create({
      data: {
        passportNumber: data.passportNumber,
        fullName: data.fullName,
        dateOfBirth: data.dateOfBirth,
        phone: data.phone || null,
        email: data.email || null,
      },
      select: { id: true, registrations: true },
    }));

  await prisma.studentRegistration.create({
    data: {
      studentId: student.id,
      agencyId: user.agencyId,
      registeredById: user.id,
      universityName: data.universityName || null,
      programName: data.programName || null,
      intake: data.intake || null,
      notes: data.notes || null,
      duplicateFlagged: isDuplicate,
    },
  });

  // The audit description names neither the student nor the other agency —
  // the audit log is readable by more people than this record is.
  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "StudentRegistration",
    entityId: student.id,
    entityLabel: user.agency?.name,
    description: `${user.agency?.name ?? "An agency"} registered a student${
      isDuplicate ? " — flagged as a possible duplicate registration" : ""
    }`,
  });

  if (isDuplicate) {
    // Only the secretariat is told, and only they can see both agencies.
    await notify({
      userIds: await resolveAudience("ADMINS_ONLY"),
      type: "COMPLAINT_UPDATE",
      title: "Possible duplicate student registration",
      body: `Passport ${data.passportNumber} is now registered by ${heldByOthers.length + 1} member agencies.`,
      actionUrl: "/admin/students",
      entityType: "Student",
      entityId: student.id,
    });
  }

  revalidatePath("/portal/students");
  revalidatePath("/admin/students");

  return {
    ok: true,
    duplicateWarning: isDuplicate,
    message: isDuplicate
      ? // Deliberately uninformative: confirms a conflict exists, names nobody.
        "This student may already be registered with another KOBAEC member. Please contact KOBAEC administration for verification before proceeding."
      : "Student registered.",
  };
}

/**
 * Pre-submission passport check.
 *
 * Same confidentiality rule as registration: returns a boolean, never the
 * identity of the holding agency. Rate-limited by nature — it is only reachable
 * from the registration form by an authenticated member.
 */
export async function checkPassport(
  passportNumber: string,
): Promise<{ exists: boolean; ownedByYou: boolean }> {
  const user = await requireAuth();

  if (!(await assertFeatureEnabled()) || !user.agencyId) {
    return { exists: false, ownedByYou: false };
  }

  const normalised = passportNumber.trim().toUpperCase();
  if (normalised.length < 6) return { exists: false, ownedByYou: false };

  const student = await prisma.student.findFirst({
    where: { passportNumber: normalised, deletedAt: null },
    select: {
      registrations: {
        where: { deletedAt: null },
        select: { agencyId: true },
      },
    },
  });

  if (!student || student.registrations.length === 0) {
    return { exists: false, ownedByYou: false };
  }

  const ownedByYou = student.registrations.some((r) => r.agencyId === user.agencyId);

  return { exists: true, ownedByYou };
}

export async function updateRegistration(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  const user = await requireAuth();

  if (!user.agencyId) {
    return { ok: false, message: "Only member agency accounts can update registrations." };
  }

  const registrationId = String(formData.get("registrationId") ?? "");

  const registration = await prisma.studentRegistration.findFirst({
    where: { id: registrationId, deletedAt: null },
    select: { id: true, agencyId: true },
  });

  if (!registration || registration.agencyId !== user.agencyId) {
    return { ok: false, message: "That registration does not belong to your agency." };
  }

  await prisma.studentRegistration.update({
    where: { id: registrationId },
    data: {
      universityName: String(formData.get("universityName") ?? "") || null,
      programName: String(formData.get("programName") ?? "") || null,
      intake: String(formData.get("intake") ?? "") || null,
      status: String(formData.get("status") ?? "REGISTERED"),
      notes: String(formData.get("notes") ?? "") || null,
    },
  });

  revalidatePath("/portal/students");
  return { ok: true, message: "Registration updated." };
}

/** Member-side list — strictly the calling agency's own registrations. */
export async function listOwnRegistrations() {
  const user = await requireAuth();
  if (!user.agencyId) return [];

  return prisma.studentRegistration.findMany({
    where: { agencyId: user.agencyId, deletedAt: null },
    orderBy: { registrationDate: "desc" },
    select: {
      id: true,
      universityName: true,
      programName: true,
      intake: true,
      status: true,
      notes: true,
      registrationDate: true,
      duplicateFlagged: true,
      student: {
        select: {
          id: true,
          fullName: true,
          passportNumber: true,
          phone: true,
          email: true,
        },
      },
      registeredBy: { select: { name: true } },
    },
  });
}

/**
 * Secretariat view of duplicate conflicts. This is the only place both
 * agencies appear together, and it requires `members.view`.
 */
export async function listDuplicateConflicts() {
  await requirePermission("members.view");

  const students = await prisma.student.findMany({
    where: {
      deletedAt: null,
      registrations: { some: { duplicateFlagged: true, deletedAt: null } },
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      fullName: true,
      passportNumber: true,
      phone: true,
      email: true,
      registrations: {
        where: { deletedAt: null },
        orderBy: { registrationDate: "asc" },
        select: {
          id: true,
          registrationDate: true,
          universityName: true,
          programName: true,
          intake: true,
          status: true,
          duplicateFlagged: true,
          agency: { select: { id: true, name: true, membershipId: true } },
          registeredBy: { select: { name: true } },
        },
      },
    },
  });

  // A conflict needs at least two live registrations; a flag left behind after
  // the other side withdrew is not a conflict.
  return students.filter((s) => s.registrations.length > 1);
}

/** Clears the duplicate flag once the secretariat has resolved the conflict. */
export async function resolveDuplicate(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  const user = await requirePermission("members.view");

  const studentId = String(formData.get("studentId") ?? "");
  const resolution = String(formData.get("resolution") ?? "").trim();

  if (resolution.length < 10) {
    return {
      ok: false,
      errors: { resolution: ["Record how the conflict was resolved (10+ characters)"] },
    };
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { passportNumber: true },
  });
  if (!student) return { ok: false, message: "Student record not found." };

  await prisma.studentRegistration.updateMany({
    where: { studentId, deletedAt: null },
    data: { duplicateFlagged: false },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "Student",
    entityId: studentId,
    entityLabel: student.passportNumber,
    description: `${user.name} resolved a duplicate student registration conflict. Resolution: ${resolution}`,
  });

  revalidatePath("/admin/students");
  return { ok: true, message: "Conflict marked resolved." };
}

export async function studentRegistrationStats() {
  await requirePermission("members.view");

  const [totalStudents, totalRegistrations, flagged, byAgency] = await Promise.all([
    prisma.student.count({ where: { deletedAt: null } }),
    prisma.studentRegistration.count({ where: { deletedAt: null } }),
    prisma.studentRegistration.count({
      where: { deletedAt: null, duplicateFlagged: true },
    }),
    prisma.studentRegistration.groupBy({
      by: ["agencyId"],
      where: { deletedAt: null },
      _count: true,
      orderBy: { _count: { agencyId: "desc" } },
      take: 10,
    }),
  ]);

  const agencies = await prisma.agency.findMany({
    where: { id: { in: byAgency.map((a) => a.agencyId) } },
    select: { id: true, name: true, membershipId: true },
  });
  const agencyById = new Map(agencies.map((a) => [a.id, a]));

  return {
    totalStudents,
    totalRegistrations,
    flagged,
    topAgencies: byAgency.map((row) => ({
      agency: agencyById.get(row.agencyId),
      count: row._count,
    })),
  };
}
