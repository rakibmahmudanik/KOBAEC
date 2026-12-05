"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DocumentType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { membershipApplicationSchema, fieldErrors } from "@/lib/validations";
import { generateApplicationReference } from "@/lib/identifiers";
import { uploadFile, validateFile } from "@/lib/storage";
import { sendEmail, emailTemplates } from "@/lib/email";
import { checkRateLimit, peekRateLimit, consumeRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { validateSignature } from "@/lib/signature";
import { getSetting, isPaymentInstructionsConfigured } from "@/lib/settings";

export type ActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  reference?: string;
};

/** Document slots the application form collects, and whether each is mandatory. */
const DOCUMENT_SLOTS: { field: string; type: DocumentType; label: string; required: boolean }[] = [
  { field: "doc_trade_license", type: "TRADE_LICENSE", label: "Trade licence", required: true },
  { field: "doc_tin", type: "TIN_CERTIFICATE", label: "TIN certificate", required: false },
  { field: "doc_company_reg", type: "COMPANY_REGISTRATION", label: "Company registration", required: false },
  { field: "doc_owner_nid", type: "OWNER_NID", label: "Owner NID", required: true },
  { field: "doc_owner_passport", type: "OWNER_PASSPORT", label: "Owner passport", required: false },
  { field: "doc_office_photo", type: "OFFICE_PHOTO", label: "Office photographs", required: false },
  { field: "doc_payment_receipt", type: "PAYMENT_RECEIPT", label: "Membership fee payment receipt", required: true },
];

/** Matches `serverActions.bodySizeLimit: "4mb"` in next.config.ts. */
const MAX_APPLICATION_TOTAL_BYTES = 4 * 1024 * 1024;

function formatPayloadSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Public membership application intake.
 *
 * Runs unauthenticated, so it is rate-limited by IP and every uploaded file is
 * re-validated server-side. The application is stored as a snapshot — approving
 * it later creates the Agency record from this data, so an edit to the agency
 * afterwards never rewrites what was actually submitted.
 */
export async function submitMembershipApplication(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ipAddress, userAgent } = await getRequestMeta();

  const who = ipAddress ?? "unknown";
  const HOUR = 60 * 60 * 1000;

  // Completed applications are what gets limited, and the counter is only
  // touched once one succeeds. Counting attempts instead punished applicants
  // for correcting a field: five typos and the form locked them out for an
  // hour, having saved nothing.
  const submissions = await peekRateLimit(`application:${who}`, 5);
  if (!submissions.allowed) {
    return {
      ok: false,
      message:
        "Too many applications submitted from this connection. Try again in an hour, or contact the secretariat.",
    };
  }

  // A separate, far looser ceiling still bounds someone hammering the endpoint
  // with junk, since rejected attempts no longer cost anything above.
  const attempts = await checkRateLimit(`application-attempt:${who}`, {
    max: 60,
    windowMs: HOUR,
  });
  if (!attempts.allowed) {
    return {
      ok: false,
      message:
        "Too many attempts from this connection. Wait a few minutes and try again, or contact the secretariat.",
    };
  }

  // Block submission until an administrator configures real payment instructions.
  const paymentSetting = await prisma.systemSetting.findUnique({
    where: { key: "membership.paymentInstructions" },
    select: { value: true },
  });
  const configuredInstructions =
    typeof paymentSetting?.value === "string" ? paymentSetting.value : "";
  if (!isPaymentInstructionsConfigured(configuredInstructions)) {
    return {
      ok: false,
      message:
        "Membership applications are temporarily paused because official fee payment details have not been published yet. Please contact the KOBAEC secretariat.",
    };
  }

  const parsed = membershipApplicationSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );

  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    // Field names and messages only — never the submitted values, which are an
    // applicant's identity and business details.
    console.warn("[applications] validation rejected", {
      fields: Object.entries(errors).map(([field, messages]) => `${field}: ${messages[0]}`),
    });
    return {
      ok: false,
      message: "Some details need correcting before this can be submitted.",
      errors,
    };
  }

  const data = parsed.data;

  // Block duplicates: one live application per email, and reject emails that
  // already belong to an approved member.
  const [existingApp, existingAgency] = await Promise.all([
    prisma.membershipApplication.findFirst({
      where: {
        email: data.email,
        status: { in: ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "INTERVIEW_REQUIRED", "EXECUTIVE_REVIEW"] },
        deletedAt: null,
      },
      select: { referenceNumber: true },
    }),
    prisma.agency.findFirst({
      where: { email: data.email, deletedAt: null },
      select: { membershipId: true },
    }),
  ]);

  if (existingAgency) {
    return {
      ok: false,
      message: `An agency is already registered with this email under membership ${existingAgency.membershipId}. Sign in instead, or contact the secretariat.`,
    };
  }

  if (existingApp) {
    return {
      ok: false,
      message: `An application from this email is already in review (reference ${existingApp.referenceNumber}). The secretariat will be in touch.`,
    };
  }

  // The signature is checked before anything is created — an application that
  // is not properly signed should not exist at all, and the pad posts a valid
  // PNG even when nobody drew on it.
  const signature = validateSignature(formData.get("signature"));
  if (!signature.ok) {
    return { ok: false, message: signature.error, errors: { signature: [signature.error] } };
  }

  // Pin the exact rules version being signed, so a later revision cannot
  // rewrite what this applicant actually agreed to.
  const rulesVersion = await prisma.policyVersion.findFirst({
    where: {
      status: "PUBLISHED",
      policy: { slug: "rules-and-regulations", deletedAt: null },
    },
    orderBy: { versionNumber: "desc" },
    select: { id: true, version: true },
  });

  // Validate required documents, file types, and combined attachment + signature size
  // before inserting the application row.
  const uploads: { type: DocumentType; file: File; required: boolean }[] = [];
  let totalFileBytes = 0;

  for (const slot of DOCUMENT_SLOTS) {
    const entries = formData
      .getAll(slot.field)
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (entries.length === 0) {
      if (slot.required) {
        return {
          ok: false,
          message: `${slot.label} is required.`,
          errors: { [slot.field]: [`${slot.label} is required`] },
        };
      }
      continue;
    }

    for (const file of entries) {
      const check = validateFile({ name: file.name, size: file.size, type: file.type });
      if (!check.valid) {
        const msg = check.error ?? `${slot.label} is invalid.`;
        return {
          ok: false,
          message: `${slot.label}: ${msg}`,
          errors: { [slot.field]: [msg] },
        };
      }
      totalFileBytes += file.size;
      uploads.push({ type: slot.type, file, required: slot.required });
    }
  }

  const signaturePayloadBytes = Buffer.byteLength(signature.dataUrl, "utf8");
  const totalSubmissionBytes = totalFileBytes + signaturePayloadBytes;
  if (totalSubmissionBytes > MAX_APPLICATION_TOTAL_BYTES) {
    const msg = `Combined size of all uploaded documents (${formatPayloadSize(totalFileBytes)}) and your signature (${formatPayloadSize(signaturePayloadBytes)}) is ${formatPayloadSize(totalSubmissionBytes)}, which exceeds the 4.00 MB submission limit. Please use smaller files or fewer attachments and try again.`;
    return {
      ok: false,
      message: msg,
      errors: { attachments: [msg] },
    };
  }

  const referenceNumber = await generateApplicationReference();

  const application = await prisma.membershipApplication.create({
    data: {
      referenceNumber,
      status: "SUBMITTED",
      submittedAt: new Date(),
      agencyName: data.agencyName,
      legalName: data.legalName,
      yearEstablished: data.yearEstablished,
      tradeLicenseNo: data.tradeLicenseNo,
      tinNumber: data.tinNumber || null,
      companyRegNo: data.companyRegNo || null,
      officeAddress: data.officeAddress,
      city: data.city,
      district: data.district || null,
      website: data.website || null,
      facebookUrl: data.facebookUrl || null,
      email: data.email,
      phone: data.phone,
      ownerName: data.ownerName,
      ownerNid: data.ownerNid || null,
      ownerPassport: data.ownerPassport || null,
      ownerPhone: data.ownerPhone,
      ownerEmail: data.ownerEmail,
      requestedType: data.requestedType,
      paymentStatus: "SUBMITTED",
      paymentAmount: data.paymentAmount,
      paymentCurrency: await getSetting<string>("membership.currency", "BDT"),
      paymentMethod: data.paymentMethod,
      paymentTransactionRef: data.paymentTransactionRef,
      paymentDate: data.paymentDate,
      signatureData: signature.dataUrl,
      signatoryName: data.signatoryName,
      signatoryRole: data.signatoryRole,
      signedAt: new Date(),
      signatureIp: ipAddress,
      signatureUserAgent: userAgent,
      rulesVersionId: rulesVersion?.id ?? null,
    },
  });

  // Uploads happen after the record exists so the files have something to
  // attach to. If an optional document fails the application still stands and
  // the secretariat can chase it, but a mandatory one failing means the
  // application is not reviewable — approval is gated on the payment receipt,
  // and the licence and NID are what verification rests on. In that case the
  // submission is rolled back rather than left looking accepted.
  const failed: { type: DocumentType; required: boolean; reason: string }[] = [];

  for (const upload of uploads) {
    try {
      const buffer = Buffer.from(await upload.file.arrayBuffer());
      const stored = await uploadFile(`applications/${application.id}`, {
        name: upload.file.name,
        size: upload.file.size,
        type: upload.file.type,
        buffer,
      });

      await prisma.agencyDocument.create({
        data: {
          applicationId: application.id,
          type: upload.type,
          title: upload.type.replace(/_/g, " ").toLowerCase(),
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          status: "PENDING_REVIEW",
        },
      });
    } catch (error) {
      console.error("[applications] upload failed", { type: upload.type, error });
      failed.push({
        type: upload.type,
        required: upload.required,
        reason: error instanceof Error ? error.message : "unknown error",
      });
    }
  }

  const requiredFailures = failed.filter((f) => f.required);

  if (requiredFailures.length > 0) {
    // Nothing half-submitted: remove the application so the applicant can
    // retry with the same email, and so the reference number is not spent on a
    // record nobody can act on.
    await prisma.agencyDocument.deleteMany({ where: { applicationId: application.id } });
    await prisma.membershipApplication.delete({ where: { id: application.id } });

    console.error("[applications] rolled back — mandatory documents could not be stored", {
      referenceNumber,
      failures: requiredFailures,
    });

    const labels = requiredFailures
      .map((f) => DOCUMENT_SLOTS.find((s) => s.type === f.type)?.label ?? f.type)
      .join(", ");

    return {
      ok: false,
      message: `Your application could not be submitted because these required documents could not be stored: ${labels}. Nothing has been saved — please try again, and contact the secretariat if it keeps failing.`,
    };
  }

  await consumeRateLimit(`application:${who}`, HOUR);

  await writeAudit({
    userId: null,
    action: "CREATE",
    entityType: "MembershipApplication",
    entityId: application.id,
    entityLabel: data.agencyName,
    description: `Membership application ${referenceNumber} submitted by ${data.agencyName}, signed by ${data.signatoryName} (${data.signatoryRole}) accepting rules version ${rulesVersion?.version ?? "unversioned"}`,
  });

  const template = emailTemplates.applicationSubmitted(data.agencyName, referenceNumber);
  void sendEmail({ to: data.email, subject: template.subject, html: template.html });

  revalidatePath("/admin/applications");

  redirect(`/apply/submitted?ref=${referenceNumber}${failed.length ? "&partial=1" : ""}`);
}

/** Public status lookup by reference number + email. */
export async function lookupApplicationStatus(reference: string, email: string) {
  return prisma.membershipApplication.findFirst({
    where: {
      referenceNumber: reference.trim().toUpperCase(),
      email: email.trim().toLowerCase(),
      deletedAt: null,
    },
    select: {
      referenceNumber: true,
      agencyName: true,
      status: true,
      submittedAt: true,
      decidedAt: true,
      decisionNote: true,
      rejectionReason: true,
      interviewScheduledAt: true,
      paymentStatus: true,
      paymentAmount: true,
      paymentCurrency: true,
      paymentMethod: true,
      paymentTransactionRef: true,
      paymentDate: true,
      paymentNote: true,
      agency: { select: { membershipId: true, slug: true } },
      documents: {
        where: { deletedAt: null },
        select: { id: true, type: true, status: true, reviewNote: true },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          toStatus: true,
          comment: true,
          createdAt: true,
        },
      },
    },
  });
}
