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
import { notify, resolveAudience } from "@/lib/notifications";
import { fieldErrors } from "@/lib/validations";
import { URGENT_VISA_CATEGORIES } from "@/lib/visa-categories";

export type VisaActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};


const articleSchema = z.object({
  title: z.string().trim().min(5, "Give the article a clear title"),
  category: z.enum([
    "D4_VISA",
    "D2_VISA",
    "VISA_ISSUANCE_NUMBER",
    "E_VISA",
    "EMBASSY_PROCEDURES",
    "IMMIGRATION",
    "PART_TIME_WORK",
    "VISA_EXTENSION",
    "CHANGE_OF_STATUS",
    "REQUIRED_DOCUMENTS",
  ]),
  summary: z.string().trim().optional(),
  content: z.string().trim().min(50, "The article is too short to be useful"),
  isPinned: z.coerce.boolean().default(false),
  publishNow: z.coerce.boolean().default(false),
});

/**
 * Creates or updates a visa reference article.
 *
 * Publishing an article in an urgent category (embassy or immigration
 * procedure) notifies the membership, because a procedural change that members
 * learn about late costs students appointments.
 */

export async function saveVisaArticle(
  _prev: VisaActionState,
  formData: FormData,
): Promise<VisaActionState> {
  const user = await requirePermission("visa.manage");

  const articleId = String(formData.get("articleId") ?? "");
  const raw = Object.fromEntries(formData.entries());
  const parsed = articleSchema.safeParse({
    ...raw,
    isPinned: raw.isPinned === "on",
    publishNow: raw.publishNow === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;
  let slug: string;
  let wasPublished = false;

  if (articleId) {
    const existing = await prisma.visaArticle.findFirst({
      where: { id: articleId, deletedAt: null },
      select: { id: true, slug: true, isPublished: true, publishedAt: true },
    });
    if (!existing) return { ok: false, message: "Article not found." };

    wasPublished = existing.isPublished;
    slug = existing.slug;

    await prisma.visaArticle.update({
      where: { id: articleId },
      data: {
        title: data.title,
        category: data.category,
        summary: data.summary || null,
        content: data.content,
        isPinned: data.isPinned,
        isPublished: data.publishNow,
        publishedAt: data.publishNow ? (existing.publishedAt ?? new Date()) : null,
      },
    });
  } else {
    const base = slugify(data.title).slice(0, 70);
    slug = base;
    let n = 1;
    while (
      await prisma.visaArticle.findUnique({ where: { slug }, select: { id: true } })
    ) {
      n += 1;
      slug = `${base}-${n}`;
    }

    await prisma.visaArticle.create({
      data: {
        slug,
        title: data.title,
        category: data.category,
        summary: data.summary || null,
        content: data.content,
        isPinned: data.isPinned,
        isPublished: data.publishNow,
        publishedAt: data.publishNow ? new Date() : null,
        authorId: user.id,
      },
    });
  }

  const article = await prisma.visaArticle.findUnique({
    where: { slug },
    select: { id: true, slug: true, title: true },
  });

  // Attachment — embassy notices are usually the source document.
  const file = formData.get("attachment");
  if (file instanceof File && file.size > 0 && article) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`visa/${article.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          visaArticleId: article.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[visa] attachment upload failed", error);
    }
  }

  await writeAudit({
    userId: user.id,
    action: articleId ? "UPDATE" : "CREATE",
    entityType: "VisaArticle",
    entityId: article?.id,
    entityLabel: data.title,
    description: `${user.name} ${articleId ? "updated" : "created"} the visa article "${data.title}"${
      data.publishNow && !wasPublished ? " and published it" : ""
    }`,
  });

  // Only notify on the transition into published, and only for the categories
  // where a late notice actually costs a student something.
  if (data.publishNow && !wasPublished && URGENT_VISA_CATEGORIES.includes(data.category)) {
    await notify({
      userIds: await resolveAudience("ALL_MEMBERS"),
      type: "ANNOUNCEMENT_PUBLISHED",
      title: `Visa knowledge updated: ${data.title}`,
      body: data.summary ?? "A procedural reference article has been published.",
      actionUrl: `/portal/visa/${slug}`,
      entityType: "VisaArticle",
      entityId: article?.id,
    });
  }

  revalidatePath("/admin/visa");
  revalidatePath("/portal/visa");
  redirect(`/admin/visa/${slug}`);
}

export async function archiveVisaArticle(
  _prev: VisaActionState,
  formData: FormData,
): Promise<VisaActionState> {
  const user = await requirePermission("visa.manage");

  const articleId = String(formData.get("articleId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const article = await prisma.visaArticle.findUnique({
    where: { id: articleId },
    select: { title: true },
  });
  if (!article) return { ok: false, message: "Article not found." };

  await prisma.visaArticle.update({
    where: { id: articleId },
    data: { deletedAt: new Date(), isPublished: false },
  });

  await writeAudit({
    userId: user.id,
    action: "DELETE",
    entityType: "VisaArticle",
    entityId: articleId,
    entityLabel: article.title,
    description: `${user.name} archived the visa article "${article.title}". Reason: ${reason}`,
  });

  revalidatePath("/admin/visa");
  revalidatePath("/portal/visa");
  redirect("/admin/visa");
}

/** Bumps the view counter without blocking the render. */
export async function recordArticleView(articleId: string): Promise<void> {
  await prisma.visaArticle
    .update({ where: { id: articleId }, data: { viewCount: { increment: 1 } } })
    .catch(() => undefined);
}

// ── Queries ────────────────────────────────────────────────────────────────

export async function listVisaArticles(
  filters: { q?: string; category?: string } = {},
  opts: { includeDrafts?: boolean } = {},
) {
  const where: Prisma.VisaArticleWhereInput = {
    deletedAt: null,
    ...(opts.includeDrafts ? {} : { isPublished: true }),
    ...(filters.category
      ? { category: filters.category as Prisma.EnumVisaCategoryFilter["equals"] }
      : {}),
    ...(filters.q
      ? {
          OR: [
            { title: { contains: filters.q, mode: "insensitive" } },
            { summary: { contains: filters.q, mode: "insensitive" } },
            { content: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  return prisma.visaArticle.findMany({
    where,
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      category: true,
      isPinned: true,
      isPublished: true,
      publishedAt: true,
      updatedAt: true,
      viewCount: true,
      author: { select: { name: true } },
    },
  });
}

export async function getVisaArticle(slug: string, includeDrafts = false) {
  await requireAuth();

  return prisma.visaArticle.findFirst({
    where: {
      slug,
      deletedAt: null,
      ...(includeDrafts ? {} : { isPublished: true }),
    },
    include: {
      author: { select: { name: true } },
      attachments: {
        where: { deletedAt: null },
        select: { id: true, fileKey: true, fileName: true, fileSize: true, caption: true },
      },
    },
  });
}

/** Article counts per category, for the category grid. */
export async function visaCategoryCounts(includeDrafts = false) {
  const rows = await prisma.visaArticle.groupBy({
    by: ["category"],
    where: { deletedAt: null, ...(includeDrafts ? {} : { isPublished: true }) },
    _count: true,
  });

  return new Map(rows.map((row) => [row.category, row._count]));
}
