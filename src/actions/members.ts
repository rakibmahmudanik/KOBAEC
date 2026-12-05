"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { randomBytes } from "crypto";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import {
  applicationDecisionSchema,
  agencyStatusChangeSchema,
  fieldErrors,
} from "@/lib/validations";
import {
  generateMembershipId,
  generatePaymentReference,
  uniqueAgencySlug,
} from "@/lib/identifiers";
import { slugify } from "@/lib/utils";
import { writeAudit } from "@/lib/audit";
import { recomputeStanding } from "@/lib/good-standing";
import {
  canApproveApplication,
  approvalBlockedReason,
} from "@/lib/application-payment";
import { sendEmail, emailTemplates } from "@/lib/email";
import { notify } from "@/lib/notifications";
import { getSetting } from "@/lib/settings";

export type MemberActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

/**
 * Confirms or rejects the membership fee an applicant says they paid.
 *
 * Deliberately separate from the application decision: an officer checks the
 * receipt against the bank or mobile-money record, and only once that lands
 * can anyone approve the application. Rejecting sends the applicant back to
 * correct the payment without rejecting the application itself.
 */
export async function verifyApplicationPayment(
  _prev: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const user = await requirePermission("applications.review");

  const applicationId = String(formData.get("applicationId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (outcome !== "VERIFIED" && outcome !== "REJECTED") {
    return { ok: false, message: "Unknown payment decision." };
  }

  if (outcome === "REJECTED" && note.length < 10) {
    return {
      ok: false,
      errors: { note: ["Say what is wrong with the payment — the applicant sees this"] },
    };
  }

  const application = await prisma.membershipApplication.findFirst({
    where: { id: applicationId, deletedAt: null },
    select: {
      id: true,
      referenceNumber: true,
      agencyName: true,
      email: true,
      status: true,
      paymentStatus: true,
      paymentAmount: true,
      paymentCurrency: true,
    },
  });
  if (!application) return { ok: false, message: "Application not found." };

  if (application.status === "APPROVED") {
    return {
      ok: false,
      message: "This application is already approved; its payment is settled.",
    };
  }

  if (application.paymentStatus === "NOT_SUBMITTED") {
    return {
      ok: false,
      message: "No payment has been submitted for this application yet.",
    };
  }

  await prisma.membershipApplication.update({
    where: { id: applicationId },
    data: {
      paymentStatus: outcome,
      paymentNote: note || null,
      paymentVerifiedById: user.id,
      paymentVerifiedAt: new Date(),
    },
  });

  await writeAudit({
    userId: user.id,
    action: outcome === "VERIFIED" ? "APPROVE" : "REJECT",
    entityType: "MembershipApplication",
    entityId: applicationId,
    entityLabel: application.agencyName,
    description: `${user.name} marked the membership fee for ${application.referenceNumber} as ${outcome.toLowerCase()}${note ? `. Note: ${note}` : ""}`,
    oldValue: { paymentStatus: application.paymentStatus },
    newValue: { paymentStatus: outcome },
  });

  if (outcome === "REJECTED") {
    void sendEmail({
      to: application.email,
      subject: `Payment could not be verified — ${application.referenceNumber}`,
      html: `<p>Dear ${application.agencyName},</p><p>We could not verify the membership fee payment submitted with your application <strong>${application.referenceNumber}</strong>.</p><p><strong>Reason:</strong> ${note}</p><p>Please contact the KOBAEC secretariat with a correct receipt so your application can proceed.</p>`,
    });
  }

  revalidatePath("/admin/applications");
  revalidatePath(`/admin/applications/${applicationId}`);

  return {
    ok: true,
    message:
      outcome === "VERIFIED"
        ? "Payment verified. The application can now be approved."
        : "Payment rejected and the applicant notified.",
  };
}

/**
 * Advances a membership application through its workflow.
 *
 * Approval is the heavy path: it provisions the Agency, the owner User, the
 * first Membership term and the membership ID in one transaction. Everything
 * else is a status transition with a recorded review note.
 */
export async function decideApplication(
  _prev: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const parsed = applicationDecisionSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const { applicationId, decision, comment } = parsed.data;

  // Approval and rejection are separately permissioned from routine review.
  const permission =
    decision === "APPROVED"
      ? "applications.approve"
      : decision === "REJECTED"
        ? "applications.reject"
        : "applications.review";
  const user = await requirePermission(permission);

  const application = await prisma.membershipApplication.findFirst({
    where: { id: applicationId, deletedAt: null },
  });
  if (!application) return { ok: false, message: "Application not found." };

  if (application.status === "APPROVED") {
    return { ok: false, message: "This application has already been approved." };
  }

  if (decision === "REJECTED" && !comment?.trim()) {
    return {
      ok: false,
      errors: { comment: ["A reason is required when rejecting an application"] },
    };
  }

  // Membership is admission in exchange for a paid fee. Approving before the
  // receipt is checked would create a member and a membership ID against money
  // nobody has confirmed arrived, so the gate is enforced here rather than
  // left to the reviewer to remember.
  if (decision === "APPROVED" && !canApproveApplication(application.paymentStatus)) {
    return {
      ok: false,
      message: `This application cannot be approved because ${approvalBlockedReason(application.paymentStatus)}. Verify the payment receipt first.`,
    };
  }

  const fromStatus = application.status;

  // ── Non-approval transitions ────────────────────────────────────────────
  if (decision !== "APPROVED") {
    await prisma.$transaction([
      prisma.membershipApplication.update({
        where: { id: applicationId },
        data: {
          status: decision,
          decisionNote: comment,
          ...(decision === "REJECTED"
            ? { rejectionReason: comment, decidedAt: new Date() }
            : {}),
        },
      }),
      prisma.applicationReview.create({
        data: {
          applicationId,
          reviewerId: user.id,
          fromStatus,
          toStatus: decision,
          comment,
        },
      }),
    ]);

    await writeAudit({
      userId: user.id,
      action: decision === "REJECTED" ? "REJECT" : "UPDATE",
      entityType: "MembershipApplication",
      entityId: applicationId,
      entityLabel: application.agencyName,
      description: `${user.name} moved application ${application.referenceNumber} from ${fromStatus} to ${decision}`,
      oldValue: { status: fromStatus },
      newValue: { status: decision },
    });

    if (decision === "REJECTED") {
      const template = emailTemplates.applicationRejected(
        application.agencyName,
        comment ?? "Not specified",
      );
      void sendEmail({
        to: application.email,
        subject: template.subject,
        html: template.html,
      });
    } else if (decision === "DOCUMENTS_REQUIRED") {
      const template = emailTemplates.documentsRequired(
        application.agencyName,
        comment ?? "See the portal for detail",
      );
      void sendEmail({
        to: application.email,
        subject: template.subject,
        html: template.html,
      });
    }

    revalidatePath("/admin/applications");
    revalidatePath(`/admin/applications/${applicationId}`);
    return { ok: true, message: `Application moved to ${decision.replace(/_/g, " ").toLowerCase()}.` };
  }

  // ── Approval ────────────────────────────────────────────────────────────
  const membershipId = await generateMembershipId();
  const paymentReference = await generatePaymentReference();
  const slug = await uniqueAgencySlug(slugify(application.agencyName));
  const durationMonths = await getSetting<number>("membership.durationMonths", 12);
  const feeAmount = await getSetting<number>("membership.feeAmount", 0);
  const currency = await getSetting<string>("membership.currency", "BDT");

  const startDate = new Date();
  const expiryDate = new Date(startDate);
  expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

  // An owner account may already exist if the person applied before.
  const existingUser = await prisma.user.findUnique({
    where: { email: application.ownerEmail },
    select: { id: true, agencyId: true },
  });

  if (existingUser?.agencyId) {
    return {
      ok: false,
      message:
        "The owner email is already linked to another member agency. Resolve the conflict before approving.",
    };
  }

  const result = await prisma.$transaction(async (tx) => {
    const agency = await tx.agency.create({
      data: {
        membershipId,
        slug,
        name: application.agencyName,
        legalName: application.legalName,
        yearEstablished: application.yearEstablished,
        tradeLicenseNo: application.tradeLicenseNo,
        tinNumber: application.tinNumber,
        companyRegNo: application.companyRegNo,
        officeAddress: application.officeAddress,
        city: application.city,
        district: application.district,
        phone: application.phone,
        email: application.email,
        website: application.website,
        facebookUrl: application.facebookUrl,
        ownerName: application.ownerName,
        ownerNid: application.ownerNid,
        ownerPassport: application.ownerPassport,
        ownerPhone: application.ownerPhone,
        ownerEmail: application.ownerEmail,
        status: "ACTIVE",
        standingStatus: "ATTENTION_REQUIRED", // recomputed below
        memberSince: startDate,
        isPubliclyListed: true,
      },
    });

    // The owner signs in by setting a password through the reset flow — no
    // temporary password is ever generated or emailed.
    const owner = existingUser
      ? await tx.user.update({
          where: { id: existingUser.id },
          data: {
            agencyId: agency.id,
            systemRole: "AGENCY_OWNER",
            status: "PENDING_VERIFICATION",
          },
        })
      : await tx.user.create({
          data: {
            email: application.ownerEmail,
            name: application.ownerName,
            phone: application.ownerPhone,
            systemRole: "AGENCY_OWNER",
            status: "PENDING_VERIFICATION",
            agencyId: agency.id,
          },
        });

    await tx.agency.update({
      where: { id: agency.id },
      data: { ownerId: owner.id },
    });

    const membership = await tx.membership.create({
      data: {
        agencyId: agency.id,
        type: application.requestedType,
        status: "ACTIVE",
        startDate,
        expiryDate,
        feeAmount,
        currency,
        // The fee was verified before this point, so the term starts paid.
        feePaid: true,
      },
    });

    // Carry the application's documents across to the agency record.
    await tx.agencyDocument.updateMany({
      where: { applicationId: application.id },
      data: { agencyId: agency.id },
    });

    // Move the verified fee into the payment ledger, where the rest of the
    // agency's financial history lives. The receipt file follows it across so
    // the record is self-contained.
    const receipt = await tx.agencyDocument.findFirst({
      where: { applicationId: application.id, type: "PAYMENT_RECEIPT", deletedAt: null },
      select: { fileKey: true },
    });

    await tx.payment.create({
      data: {
        referenceNumber: paymentReference,
        agencyId: agency.id,
        membershipId: membership.id,
        type: "MEMBERSHIP_FEE",
        status: "VERIFIED",
        amount: application.paymentAmount ?? feeAmount,
        currency: application.paymentCurrency,
        method: application.paymentMethod,
        transactionRef: application.paymentTransactionRef,
        paidAt: application.paymentDate,
        receiptFileKey: receipt?.fileKey ?? null,
        verifiedById: application.paymentVerifiedById,
        verifiedAt: application.paymentVerifiedAt,
        note: `Membership fee submitted with application ${application.referenceNumber}`,
      },
    });

    await tx.membershipApplication.update({
      where: { id: application.id },
      data: {
        status: "APPROVED",
        agencyId: agency.id,
        decidedAt: new Date(),
        decisionNote: comment,
      },
    });

    await tx.applicationReview.create({
      data: {
        applicationId: application.id,
        reviewerId: user.id,
        fromStatus,
        toStatus: "APPROVED",
        comment,
      },
    });

    // The rules were signed at application time. Turn that into a standing
    // acceptance against the agency, carrying the signature across, so the
    // compliance engine sees it and the signed mark stays attached to the
    // exact version that was signed.
    if (application.rulesVersionId && application.signatureData) {
      const version = await tx.policyVersion.findUnique({
        where: { id: application.rulesVersionId },
        select: { id: true, version: true },
      });

      if (version) {
        await tx.policyAcceptance.create({
          data: {
            policyVersionId: version.id,
            agencyId: agency.id,
            userId: owner.id,
            versionLabel: version.version,
            acceptedAt: application.signedAt ?? new Date(),
            ipAddress: application.signatureIp,
            userAgent: application.signatureUserAgent,
            signatureData: application.signatureData,
            signatoryName: application.signatoryName,
          },
        });
      }
    }

    const token = randomBytes(32).toString("hex");
    await tx.verificationToken.create({
      data: {
        identifier: owner.email,
        token,
        purpose: "PASSWORD_RESET",
        expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return { agency, owner, membership, token };
  });

  await recomputeStanding(result.agency.id);

  await writeAudit({
    userId: user.id,
    action: "APPROVE",
    entityType: "MembershipApplication",
    entityId: applicationId,
    entityLabel: application.agencyName,
    description: `${user.name} approved application ${application.referenceNumber}; ${application.agencyName} admitted as ${membershipId}`,
    oldValue: { status: fromStatus },
    newValue: { status: "APPROVED", membershipId },
  });

  const approvalEmail = emailTemplates.applicationApproved(
    application.agencyName,
    membershipId,
  );
  void sendEmail({
    to: application.email,
    subject: approvalEmail.subject,
    html: approvalEmail.html,
  });

  // Separate mail to the owner so they can set a password and sign in.
  const setupEmail = emailTemplates.passwordReset(
    application.ownerName,
    result.token,
  );
  void sendEmail({
    to: application.ownerEmail,
    subject: "Set up your KOBAEC member portal account",
    html: setupEmail.html,
  });

  await notify({
    userIds: [result.owner.id],
    type: "MEMBERSHIP_APPROVED",
    title: "Membership approved",
    body: `${application.agencyName} has been admitted to KOBAEC as ${membershipId}.`,
    actionUrl: "/portal",
    entityType: "Agency",
    entityId: result.agency.id,
  });

  revalidateTag("members");
  revalidatePath("/admin/applications");
  revalidatePath("/admin/members");
  revalidatePath("/members");

  return {
    ok: true,
    message: `Approved. ${application.agencyName} admitted as ${membershipId}.`,
  };
}

/**
 * Suspends, reinstates or terminates a member agency.
 *
 * The change cascades: portal access narrows, the public directory and
 * verification page reflect it immediately, and standing is recomputed.
 */
export async function changeAgencyStatus(
  _prev: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const parsed = agencyStatusChangeSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const { agencyId, status, reason } = parsed.data;

  const permission =
    status === "SUSPENDED"
      ? "members.suspend"
      : status === "TERMINATED"
        ? "members.terminate"
        : "members.reinstate";
  const user = await requirePermission(permission);

  const agency = await prisma.agency.findFirst({
    where: { id: agencyId, deletedAt: null },
    select: { id: true, name: true, status: true, membershipId: true, ownerId: true },
  });
  if (!agency) return { ok: false, message: "Agency not found." };

  if (agency.status === status) {
    return { ok: false, message: `This agency is already ${status.toLowerCase()}.` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.agency.update({
      where: { id: agencyId },
      data: {
        status,
        internalNotes: reason,
        ...(status === "TERMINATED" ? { isPubliclyListed: false } : {}),
      },
    });

    await tx.membership.updateMany({
      where: { agencyId, deletedAt: null, status: { in: ["ACTIVE", "SUSPENDED"] } },
      data: {
        status:
          status === "TERMINATED"
            ? "TERMINATED"
            : status === "SUSPENDED"
              ? "SUSPENDED"
              : "ACTIVE",
      },
    });

    // Terminated members lose portal access entirely; suspended members keep
    // read access so they can respond to the reason for suspension.
    if (status === "TERMINATED") {
      await tx.user.updateMany({
        where: { agencyId, deletedAt: null },
        data: { status: "DISABLED" },
      });
    } else if (status === "ACTIVE") {
      await tx.user.updateMany({
        where: { agencyId, deletedAt: null, status: "DISABLED" },
        data: { status: "ACTIVE" },
      });
    }
  });

  await recomputeStanding(agencyId);

  await writeAudit({
    userId: user.id,
    action:
      status === "SUSPENDED"
        ? "SUSPEND"
        : status === "TERMINATED"
          ? "TERMINATE"
          : "REINSTATE",
    entityType: "Agency",
    entityId: agencyId,
    entityLabel: agency.name,
    description: `${user.name} changed ${agency.name} (${agency.membershipId}) from ${agency.status} to ${status}. Reason: ${reason}`,
    oldValue: { status: agency.status },
    newValue: { status, reason },
  });

  if (agency.ownerId && status !== "TERMINATED") {
    await notify({
      userIds: [agency.ownerId],
      type: "WARNING_ISSUED",
      title: `Membership status changed to ${status.toLowerCase()}`,
      body: reason,
      actionUrl: "/portal/compliance",
      entityType: "Agency",
      entityId: agencyId,
    });
  }

  revalidateTag("members");
  revalidatePath("/admin/members");
  revalidatePath(`/admin/members/${agencyId}`);
  revalidatePath("/members");
  revalidatePath("/verify");

  return { ok: true, message: `${agency.name} is now ${status.toLowerCase()}.` };
}

/** Manual override of the computed good-standing status. */
export async function overrideStanding(
  _prev: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const user = await requirePermission("members.standing.override");

  const agencyId = String(formData.get("agencyId") ?? "");
  const standing = String(formData.get("standing") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const clear = formData.get("clear") === "on";

  if (!agencyId) return { ok: false, message: "Agency not specified." };
  if (!clear && reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { name: true, standingStatus: true },
  });
  if (!agency) return { ok: false, message: "Agency not found." };

  if (clear) {
    await prisma.agency.update({
      where: { id: agencyId },
      data: {
        standingOverride: false,
        standingOverrideReason: null,
        standingOverrideById: null,
      },
    });
    await recomputeStanding(agencyId);
  } else {
    await prisma.agency.update({
      where: { id: agencyId },
      data: {
        standingStatus: standing as never,
        standingOverride: true,
        standingOverrideReason: reason,
        standingOverrideById: user.id,
        standingComputedAt: new Date(),
      },
    });
  }

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "Agency",
    entityId: agencyId,
    entityLabel: agency.name,
    description: clear
      ? `${user.name} cleared the good-standing override on ${agency.name}`
      : `${user.name} overrode good standing for ${agency.name} to ${standing}. Reason: ${reason}`,
    oldValue: { standingStatus: agency.standingStatus },
    newValue: clear ? { override: false } : { standingStatus: standing, reason },
  });

  revalidatePath(`/admin/members/${agencyId}`);
  return { ok: true, message: clear ? "Override cleared." : "Standing overridden." };
}
