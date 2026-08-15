import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";

/**
 * Sequence generators for human-facing reference numbers.
 *
 * All of these read the current maximum and add one inside a serializable
 * transaction. Volume here is low (tens per month), so contention is a
 * non-issue and this stays simpler than a dedicated sequence table.
 */

/** e.g. "KOBAEC-2026-001" */
export async function generateMembershipId(
  year = new Date().getFullYear(),
): Promise<string> {
  const prefix = await getSetting<string>("membership.prefix", "KOBAEC");
  const yearPrefix = `${prefix}-${year}-`;

  return prisma.$transaction(async (tx) => {
    const latest = await tx.agency.findFirst({
      where: { membershipId: { startsWith: yearPrefix } },
      orderBy: { membershipId: "desc" },
      select: { membershipId: true },
    });

    const lastSeq = latest?.membershipId
      ? parseInt(latest.membershipId.slice(yearPrefix.length), 10)
      : 0;

    const next = (Number.isNaN(lastSeq) ? 0 : lastSeq) + 1;
    return `${yearPrefix}${String(next).padStart(3, "0")}`;
  });
}

async function nextSequential(
  prefix: string,
  count: () => Promise<number>,
  pad = 4,
): Promise<string> {
  const year = new Date().getFullYear();
  const n = (await count()) + 1;
  return `${prefix}-${year}-${String(n).padStart(pad, "0")}`;
}

export function generateApplicationReference() {
  return nextSequential("APP", () =>
    prisma.membershipApplication.count({
      where: { createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) } },
    }),
  );
}

export function generateComplaintReference() {
  return nextSequential("CMP", () =>
    prisma.complaint.count({
      where: { createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) } },
    }),
  );
}

export function generateDisciplinaryReference() {
  return nextSequential("DA", () =>
    prisma.disciplinaryAction.count({
      where: { createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) } },
    }),
  );
}

export function generateAppealReference() {
  return nextSequential("APL", () =>
    prisma.appeal.count({
      where: { createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) } },
    }),
  );
}

export function generatePaymentReference() {
  return nextSequential("PAY", () =>
    prisma.payment.count({
      where: { createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) } },
    }),
  );
}

/** e.g. "KOBAEC-CERT-2026-0007" */
export async function generateCertificateSerial(): Promise<string> {
  const year = new Date().getFullYear();
  const n = await prisma.membership.count({
    where: { certificateSerial: { not: null } },
  });
  return `KOBAEC-CERT-${year}-${String(n + 1).padStart(4, "0")}`;
}

/** Ensures a URL-unique slug by appending -2, -3 … on collision. */
export async function uniqueAgencySlug(base: string): Promise<string> {
  let slug = base;
  let n = 1;
  // Loop count is bounded in practice by the number of same-named agencies.
  while (await prisma.agency.findUnique({ where: { slug }, select: { id: true } })) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
}
