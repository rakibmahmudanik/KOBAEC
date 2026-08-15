import { prisma } from "@/lib/prisma";

/**
 * Shared portal queries. Kept out of page files so the layout, the dashboard
 * and the policies page all count "pending policies" the same way — a
 * mismatch between the sidebar badge and the page body reads as a bug.
 */

/** Published versions requiring acknowledgement that this agency has not accepted. */
export async function getPendingPolicyVersions(agencyId: string) {
  return prisma.policyVersion.findMany({
    where: {
      status: "PUBLISHED",
      requiresAcknowledgement: true,
      policy: { deletedAt: null },
      acceptances: { none: { agencyId } },
    },
    orderBy: { publishedAt: "desc" },
    select: {
      id: true,
      version: true,
      publishedAt: true,
      effectiveAt: true,
      acknowledgementDeadline: true,
      changeSummary: true,
      policy: { select: { id: true, slug: true, title: true, category: true } },
    },
  });
}

export async function countPendingPolicies(agencyId: string): Promise<number> {
  return prisma.policyVersion.count({
    where: {
      status: "PUBLISHED",
      requiresAcknowledgement: true,
      policy: { deletedAt: null },
      acceptances: { none: { agencyId } },
    },
  });
}

/** Announcements visible to this agency, honouring audience targeting. */
export async function getVisibleAnnouncements(
  agencyId: string,
  opts: { take?: number; unreadOnlyForUserId?: string } = {},
) {
  return prisma.announcement.findMany({
    where: {
      deletedAt: null,
      publishedAt: { not: null, lte: new Date() },
      OR: [
        { audienceScope: "ALL_MEMBERS" },
        { audienceScope: "SPECIFIC_AGENCIES", targets: { some: { agencyId } } },
      ],
      ...(opts.unreadOnlyForUserId
        ? { reads: { none: { userId: opts.unreadOnlyForUserId } } }
        : {}),
    },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
    take: opts.take,
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      priority: true,
      category: true,
      publishedAt: true,
      isPinned: true,
    },
  });
}

export async function countUnreadAnnouncements(
  agencyId: string,
  userId: string,
): Promise<number> {
  return prisma.announcement.count({
    where: {
      deletedAt: null,
      publishedAt: { not: null, lte: new Date() },
      reads: { none: { userId } },
      OR: [
        { audienceScope: "ALL_MEMBERS" },
        { audienceScope: "SPECIFIC_AGENCIES", targets: { some: { agencyId } } },
      ],
    },
  });
}

/** Current membership term, or null if the agency has never had one. */
export async function getCurrentMembership(agencyId: string) {
  return prisma.membership.findFirst({
    where: { agencyId, deletedAt: null },
    orderBy: { expiryDate: "desc" },
    select: {
      id: true,
      type: true,
      status: true,
      startDate: true,
      expiryDate: true,
      feePaid: true,
      feeAmount: true,
      currency: true,
      certificateSerial: true,
      certificateIssuedAt: true,
    },
  });
}
