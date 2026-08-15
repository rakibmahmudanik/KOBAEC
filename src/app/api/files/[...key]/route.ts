import { NextResponse, type NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { readFileBytes } from "@/lib/storage";
import { writeAudit } from "@/lib/audit";

/**
 * Authenticated file proxy.
 *
 * Uploaded documents are never publicly addressable. Every download resolves
 * the storage key back to the record that owns it and re-checks authorisation
 * against the caller — a leaked URL is useless without a valid session that
 * also passes the ownership test.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { key: segments } = await params;
  const fileKey = segments.join("/");

  // Reject traversal attempts before any lookup.
  if (fileKey.includes("..") || fileKey.startsWith("/")) {
    return NextResponse.json({ error: "Invalid file key" }, { status: 400 });
  }

  const access = await resolveAccess(fileKey, user);
  if (!access.allowed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await readFileBytes(fileKey);
  } catch (error) {
    console.error("[files] read failed", { fileKey, error });
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Downloads of member documents are themselves auditable events.
  if (access.audit) {
    await writeAudit({
      userId: user.id,
      action: "DOWNLOAD",
      entityType: access.entityType ?? "File",
      entityId: access.entityId,
      entityLabel: access.fileName,
      description: `${user.name} downloaded ${access.fileName ?? fileKey}`,
    });
  }

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": access.mimeType ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(access.fileName ?? "document")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

type AccessResult = {
  allowed: boolean;
  audit?: boolean;
  fileName?: string;
  mimeType?: string;
  entityType?: string;
  entityId?: string;
};

async function resolveAccess(
  fileKey: string,
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
): Promise<AccessResult> {
  // ── Agency / application documents ──────────────────────────────────────
  const agencyDoc = await prisma.agencyDocument.findFirst({
    where: { fileKey, deletedAt: null },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      agencyId: true,
      application: { select: { email: true, agencyId: true } },
    },
  });

  if (agencyDoc) {
    const ownsIt = agencyDoc.agencyId && agencyDoc.agencyId === user.agencyId;
    const isReviewer =
      isStaffRole(user.systemRole) &&
      (user.permissions.has("applications.view") || user.permissions.has("members.view"));

    return {
      allowed: Boolean(ownsIt || isReviewer),
      audit: true,
      fileName: agencyDoc.fileName,
      mimeType: agencyDoc.mimeType,
      entityType: "AgencyDocument",
      entityId: agencyDoc.id,
    };
  }

  // ── Document library ────────────────────────────────────────────────────
  const libraryDoc = await prisma.libraryDocument.findFirst({
    where: { fileKey, deletedAt: null },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      isPublic: true,
      audienceScope: true,
    },
  });

  if (libraryDoc) {
    const allowed =
      libraryDoc.isPublic ||
      (libraryDoc.audienceScope === "ALL_MEMBERS" &&
        user.permissions.has("documents.view")) ||
      (libraryDoc.audienceScope === "EXECUTIVE_ONLY" &&
        ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"].includes(user.systemRole)) ||
      (libraryDoc.audienceScope === "ADMINS_ONLY" &&
        ["SUPER_ADMIN", "ADMIN"].includes(user.systemRole));

    if (allowed) {
      await prisma.libraryDocument.update({
        where: { id: libraryDoc.id },
        data: { downloadCount: { increment: 1 } },
      });
    }

    return {
      allowed,
      fileName: libraryDoc.fileName,
      mimeType: libraryDoc.mimeType,
      entityType: "LibraryDocument",
      entityId: libraryDoc.id,
    };
  }

  // ── Polymorphic attachments (complaints, meetings, messages…) ───────────
  const attachment = await prisma.attachment.findFirst({
    where: { fileKey, deletedAt: null },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      complaintId: true,
      disciplinaryActionId: true,
      appealId: true,
      messageId: true,
      announcementId: true,
      meetingId: true,
      discussionId: true,
      discussionCommentId: true,
      universityId: true,
      visaArticleId: true,
    },
  });

  if (!attachment) return { allowed: false };

  // Complaint and disciplinary evidence is the most sensitive material in the
  // system — restricted to the parties involved and authorised handlers.
  if (attachment.complaintId) {
    const complaint = await prisma.complaint.findUnique({
      where: { id: attachment.complaintId },
      select: {
        complainantAgencyId: true,
        respondentAgencyId: true,
        assignedToId: true,
      },
    });

    const isParty =
      user.agencyId &&
      (complaint?.complainantAgencyId === user.agencyId ||
        complaint?.respondentAgencyId === user.agencyId);
    const isHandler =
      complaint?.assignedToId === user.id ||
      user.permissions.has("complaints.manage") ||
      user.systemRole === "SUPER_ADMIN";

    return {
      allowed: Boolean(isParty || isHandler),
      audit: true,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      entityType: "Complaint",
      entityId: attachment.complaintId,
    };
  }

  if (attachment.disciplinaryActionId || attachment.appealId) {
    const allowed =
      user.permissions.has("disciplinary.view") ||
      (await isPartyToDisciplinary(user.agencyId, attachment));

    return {
      allowed,
      audit: true,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      entityType: attachment.appealId ? "Appeal" : "DisciplinaryAction",
      entityId: attachment.appealId ?? attachment.disciplinaryActionId ?? undefined,
    };
  }

  if (attachment.messageId) {
    const member = await prisma.conversationMember.findFirst({
      where: {
        userId: user.id,
        conversation: { messages: { some: { id: attachment.messageId } } },
      },
      select: { id: true },
    });
    return {
      allowed: Boolean(member),
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
    };
  }

  // Announcements, meetings, discussions and knowledge-base attachments are
  // available to any authenticated member.
  return {
    allowed: true,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
  };
}

async function isPartyToDisciplinary(
  agencyId: string | null,
  attachment: { disciplinaryActionId: string | null; appealId: string | null },
): Promise<boolean> {
  if (!agencyId) return false;

  if (attachment.disciplinaryActionId) {
    const action = await prisma.disciplinaryAction.findUnique({
      where: { id: attachment.disciplinaryActionId },
      select: { agencyId: true },
    });
    return action?.agencyId === agencyId;
  }

  if (attachment.appealId) {
    const appeal = await prisma.appeal.findUnique({
      where: { id: attachment.appealId },
      select: { agencyId: true },
    });
    return appeal?.agencyId === agencyId;
  }

  return false;
}
