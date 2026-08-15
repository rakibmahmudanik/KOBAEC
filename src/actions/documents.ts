"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { uploadFile, deleteFile } from "@/lib/storage";
import { writeAudit } from "@/lib/audit";
import { notify, resolveAudience } from "@/lib/notifications";
import { fieldErrors } from "@/lib/validations";

export type DocumentActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const documentSchema = z.object({
  title: z.string().trim().min(3, "Give the document a clear title"),
  category: z.enum([
    "KOBAEC_POLICIES",
    "MEMBERSHIP_DOCUMENTS",
    "AGREEMENTS",
    "STUDENT_TEMPLATES",
    "UNIVERSITY_DOCUMENTS",
    "MEETING_MINUTES",
    "OFFICIAL_LETTERS",
    "COMPLAINT_FORMS",
    "ORGANIZATION_FORMS",
  ]),
  description: z.string().trim().optional(),
  version: z.string().trim().default("1.0"),
  audienceScope: z.enum(["ALL_MEMBERS", "EXECUTIVE_ONLY", "ADMINS_ONLY"]),
  isPublic: z.coerce.boolean().default(false),
  notifyMembers: z.coerce.boolean().default(false),
  /** Set when this supersedes an existing document. */
  supersedesId: z.string().optional(),
});

/**
 * Adds a document to the shared library.
 *
 * Supersede rather than overwrite: pointing a new upload at an existing
 * document chains the versions, so a member who bookmarked v1 still resolves
 * to a real file and the history of what was circulated stays intact.
 */
export async function uploadLibraryDocument(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const user = await requirePermission("documents.upload");

  const raw = Object.fromEntries(formData.entries());
  const parsed = documentSchema.safeParse({
    ...raw,
    isPublic: raw.isPublic === "on",
    notifyMembers: raw.notifyMembers === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;
  const file = formData.get("document");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, errors: { document: ["Choose a file to upload"] } };
  }

  // A public document reaching a restricted audience is a contradiction; the
  // form offers both, so reconcile rather than storing something incoherent.
  if (data.isPublic && data.audienceScope !== "ALL_MEMBERS") {
    return {
      ok: false,
      message:
        "A publicly downloadable document cannot also be restricted to executives or admins. Pick one.",
    };
  }

  // previousVersionId is unique, so a document can only be superseded once.
  // Checked before the upload so a rejected chain does not leave an orphaned
  // object in storage.
  if (data.supersedesId) {
    const target = await prisma.libraryDocument.findFirst({
      where: { id: data.supersedesId, deletedAt: null },
      select: { title: true, nextVersion: { select: { id: true, version: true } } },
    });
    if (!target) {
      return { ok: false, errors: { supersedesId: ["That document no longer exists"] } };
    }
    if (target.nextVersion) {
      return {
        ok: false,
        errors: {
          supersedesId: [
            `"${target.title}" has already been superseded by v${target.nextVersion.version}. Supersede that version instead.`,
          ],
        },
      };
    }
  }

  let stored;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    stored = await uploadFile("library", {
      name: file.name,
      size: file.size,
      type: file.type,
      buffer,
    });
  } catch (error) {
    console.error("[documents] upload failed", error);
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Upload failed. Check the file type and size.",
    };
  }

  const document = await prisma.libraryDocument.create({
    data: {
      title: data.title,
      category: data.category,
      description: data.description || null,
      version: data.version,
      audienceScope: data.audienceScope,
      isPublic: data.isPublic,
      fileKey: stored.key,
      fileName: stored.fileName,
      fileSize: stored.fileSize,
      mimeType: stored.mimeType,
      uploadedById: user.id,
      previousVersionId: data.supersedesId || null,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "LibraryDocument",
    entityId: document.id,
    entityLabel: data.title,
    description: `${user.name} uploaded "${data.title}" (v${data.version}) to the ${data.category.replace(/_/g, " ").toLowerCase()} library${
      data.supersedesId ? ", superseding an earlier version" : ""
    }`,
  });

  if (data.notifyMembers && data.audienceScope === "ALL_MEMBERS") {
    await notify({
      userIds: await resolveAudience("ALL_MEMBERS"),
      type: "ANNOUNCEMENT_PUBLISHED",
      title: `New document: ${data.title}`,
      body: data.description ?? "A new document is available in the library.",
      actionUrl: "/portal/documents",
      entityType: "LibraryDocument",
      entityId: document.id,
    });
  }

  revalidatePath("/admin/documents");
  revalidatePath("/portal/documents");

  return { ok: true, message: `"${data.title}" uploaded.` };
}

export async function updateLibraryDocument(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const user = await requirePermission("documents.upload");

  const documentId = String(formData.get("documentId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const audienceScope = String(formData.get("audienceScope") ?? "");
  const isPublic = formData.get("isPublic") === "on";

  if (title.length < 3) {
    return { ok: false, errors: { title: ["Give the document a clear title"] } };
  }

  const document = await prisma.libraryDocument.findFirst({
    where: { id: documentId, deletedAt: null },
    select: { id: true, title: true, audienceScope: true, isPublic: true },
  });
  if (!document) return { ok: false, message: "Document not found." };

  await prisma.libraryDocument.update({
    where: { id: documentId },
    data: {
      title,
      description: description || null,
      audienceScope: audienceScope as never,
      isPublic,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "LibraryDocument",
    entityId: documentId,
    entityLabel: title,
    description: `${user.name} updated the library document "${document.title}"`,
    oldValue: { audienceScope: document.audienceScope, isPublic: document.isPublic },
    newValue: { audienceScope, isPublic },
  });

  revalidatePath("/admin/documents");
  revalidatePath("/portal/documents");

  return { ok: true, message: "Document updated." };
}

/**
 * Removes a document from circulation.
 *
 * Soft-deletes the record and removes the stored object. The row is kept so
 * the audit entry still resolves to something — "who removed what, when" needs
 * the what to exist.
 */
export async function deleteLibraryDocument(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const user = await requirePermission("documents.delete");

  const documentId = String(formData.get("documentId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const document = await prisma.libraryDocument.findFirst({
    where: { id: documentId, deletedAt: null },
    select: { id: true, title: true, fileKey: true, downloadCount: true },
  });
  if (!document) return { ok: false, message: "Document not found." };

  await prisma.libraryDocument.update({
    where: { id: documentId },
    data: { deletedAt: new Date() },
  });

  await deleteFile(document.fileKey).catch((error) =>
    console.error("[documents] object delete failed", error),
  );

  await writeAudit({
    userId: user.id,
    action: "DELETE",
    entityType: "LibraryDocument",
    entityId: documentId,
    entityLabel: document.title,
    description: `${user.name} removed "${document.title}" from the document library after ${document.downloadCount} download(s). Reason: ${reason}`,
  });

  revalidatePath("/admin/documents");
  revalidatePath("/portal/documents");

  return { ok: true, message: `"${document.title}" removed from the library.` };
}
