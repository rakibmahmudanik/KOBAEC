"use server";

import { revalidatePath, revalidateTag } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission, getRequestMeta } from "@/lib/session";
import { policyAcceptanceSchema, policyVersionSchema, fieldErrors } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";
import { recomputeStanding } from "@/lib/good-standing";
import { notify, resolveAudience, agencyOwnerIds, absoluteUrl } from "@/lib/notifications";
import { emailTemplates } from "@/lib/email";

export type PolicyActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

/**
 * Records an agency's acceptance of a specific policy version.
 *
 * The acceptance is a legal record: it stores the version label, timestamp,
 * acting user and IP address, and is never updated afterwards. Accepting a
 * later version does not overwrite the earlier row.
 */
export async function acceptPolicyVersion(
  _prev: PolicyActionState,
  formData: FormData,
): Promise<PolicyActionState> {
  const user = await requireAuth();

  // Only the agency owner may bind the agency. Staff can read policies but
  // cannot accept on the agency's behalf.
  if (!user.permissions.has("policies.accept") || !user.agencyId) {
    return {
      ok: false,
      message:
        "Only the agency owner account can record acceptance of a KOBAEC policy.",
    };
  }

  const parsed = policyAcceptanceSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const version = await prisma.policyVersion.findFirst({
    where: { id: parsed.data.policyVersionId, status: "PUBLISHED" },
    select: {
      id: true,
      version: true,
      policy: { select: { id: true, title: true } },
    },
  });

  if (!version) {
    return {
      ok: false,
      message: "That policy version is not available for acceptance.",
    };
  }

  const existing = await prisma.policyAcceptance.findUnique({
    where: {
      policyVersionId_agencyId: {
        policyVersionId: version.id,
        agencyId: user.agencyId,
      },
    },
    select: { id: true },
  });

  if (existing) {
    return { ok: true, message: "This version was already accepted." };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await prisma.policyAcceptance.create({
    data: {
      policyVersionId: version.id,
      agencyId: user.agencyId,
      userId: user.id,
      versionLabel: version.version,
      ipAddress,
      userAgent,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "PolicyAcceptance",
    entityId: version.id,
    entityLabel: `${version.policy.title} v${version.version}`,
    description: `${user.agency?.name ?? "Agency"} accepted ${version.policy.title} v${version.version}`,
  });

  // Acceptance can flip the agency back into good standing.
  await recomputeStanding(user.agencyId);

  revalidatePath("/portal/policies");
  revalidatePath("/portal");

  return {
    ok: true,
    message: `${version.policy.title} v${version.version} accepted and recorded.`,
  };
}

/**
 * Publishes a new immutable version of a policy.
 *
 * Prior versions are marked SUPERSEDED rather than edited — the acceptance
 * records that point at them must keep resolving to the exact text an agency
 * agreed to.
 */
export async function publishPolicyVersion(
  _prev: PolicyActionState,
  formData: FormData,
): Promise<PolicyActionState> {
  const user = await requirePermission("policies.publish");

  const parsed = policyVersionSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const data = parsed.data;

  const policy = await prisma.policy.findFirst({
    where: { id: data.policyId, deletedAt: null },
    select: {
      id: true,
      title: true,
      slug: true,
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
        select: { versionNumber: true },
      },
    },
  });

  if (!policy) return { ok: false, message: "Policy not found." };

  const nextVersionNumber = (policy.versions[0]?.versionNumber ?? 0) + 1;
  const now = new Date();

  const version = await prisma.$transaction(async (tx) => {
    await tx.policyVersion.updateMany({
      where: { policyId: policy.id, status: "PUBLISHED" },
      data: { status: "SUPERSEDED", supersededAt: now },
    });

    return tx.policyVersion.create({
      data: {
        policyId: policy.id,
        version: data.version,
        versionNumber: nextVersionNumber,
        status: "PUBLISHED",
        content: data.content,
        changeSummary: data.changeSummary,
        requiresAcknowledgement: data.requiresAcknowledgement,
        acknowledgementDeadline: data.acknowledgementDeadline,
        effectiveAt: data.effectiveAt ?? now,
        publishedAt: now,
        authorId: user.id,
      },
    });
  });

  await writeAudit({
    userId: user.id,
    action: "PUBLISH",
    entityType: "PolicyVersion",
    entityId: version.id,
    entityLabel: `${policy.title} v${data.version}`,
    description: `${user.name} published ${policy.title} v${data.version}${
      data.requiresAcknowledgement ? " (acknowledgement required)" : ""
    }`,
    newValue: {
      version: data.version,
      requiresAcknowledgement: data.requiresAcknowledgement,
    },
  });

  // Notify members. Acknowledgement-required versions reach owners only,
  // since only owners can act on them.
  const url = absoluteUrl(`/portal/policies/${policy.slug}`);
  const template = emailTemplates.policyPublished(policy.title, data.version, url);

  if (data.requiresAcknowledgement) {
    const activeAgencies = await prisma.agency.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { id: true },
    });
    const owners = await agencyOwnerIds(activeAgencies.map((a) => a.id));

    await notify({
      userIds: owners,
      type: "POLICY_ACKNOWLEDGEMENT_REQUIRED",
      title: `Action required: ${policy.title} v${data.version}`,
      body: data.changeSummary ?? "A new version has been published and must be acknowledged.",
      actionUrl: `/portal/policies/${policy.slug}`,
      entityType: "PolicyVersion",
      entityId: version.id,
      email: { subject: template.subject, html: template.html },
    });
  } else {
    await notify({
      userIds: await resolveAudience("ALL_MEMBERS"),
      type: "POLICY_PUBLISHED",
      title: `${policy.title} v${data.version} published`,
      body: data.changeSummary ?? undefined,
      actionUrl: `/portal/policies/${policy.slug}`,
      entityType: "PolicyVersion",
      entityId: version.id,
    });
  }

  revalidateTag("policies");
  revalidatePath("/admin/policies");
  revalidatePath("/policies");
  revalidatePath("/portal/policies");

  return { ok: true, message: `Version ${data.version} published.` };
}

/** Acceptance tracking for one policy version — the admin compliance view. */
export async function getAcceptanceStatus(policyVersionId: string) {
  await requirePermission("policies.acceptance.view");

  const [accepted, pending] = await Promise.all([
    prisma.policyAcceptance.findMany({
      where: { policyVersionId },
      orderBy: { acceptedAt: "desc" },
      select: {
        id: true,
        acceptedAt: true,
        versionLabel: true,
        agency: { select: { id: true, name: true, membershipId: true } },
        user: { select: { name: true } },
      },
    }),
    prisma.agency.findMany({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        policyAcceptances: { none: { policyVersionId } },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, membershipId: true, email: true },
    }),
  ]);

  return { accepted, pending };
}
