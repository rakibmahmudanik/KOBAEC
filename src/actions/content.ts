"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { policySchema, announcementSchema, fieldErrors } from "@/lib/validations";
import { slugify } from "@/lib/utils";
import { writeAudit } from "@/lib/audit";
import { notify, resolveAudience, absoluteUrl } from "@/lib/notifications";
import { emailTemplates } from "@/lib/email";

export type ContentActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

/**
 * Creates the policy container. Content is added separately by publishing a
 * version, which keeps "a policy exists" and "this exact text is in force"
 * as two distinct, separately-permissioned acts.
 */
export async function createPolicy(
  _prev: ContentActionState,
  formData: FormData,
): Promise<ContentActionState> {
  const user = await requirePermission("policies.create");

  const raw = Object.fromEntries(formData.entries());
  const parsed = policySchema.safeParse({ ...raw, isPublic: raw.isPublic === "on" });

  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const data = parsed.data;
  const base = slugify(data.title);

  let slug = base;
  let n = 1;
  while (await prisma.policy.findUnique({ where: { slug }, select: { id: true } })) {
    n += 1;
    slug = `${base}-${n}`;
  }

  const count = await prisma.policy.count();

  const policy = await prisma.policy.create({
    data: {
      slug,
      title: data.title,
      category: data.category,
      summary: data.summary || null,
      isPublic: data.isPublic,
      displayOrder: count,
    },
  });

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "Policy",
    entityId: policy.id,
    entityLabel: policy.title,
    description: `${user.name} created the policy "${policy.title}"`,
  });

  revalidateTag("policies");
  revalidatePath("/admin/policies");
  redirect(`/admin/policies/${slug}`);
}

/**
 * Creates an announcement, optionally publishing it immediately.
 *
 * Publishing fans out in-app notifications to the resolved audience and, for
 * urgent and important notices, email as well — routine notices do not earn
 * an inbox interruption.
 */
export async function createAnnouncement(
  _prev: ContentActionState,
  formData: FormData,
): Promise<ContentActionState> {
  const user = await requirePermission("announcements.create");

  const raw = Object.fromEntries(formData.entries());
  const parsed = announcementSchema.safeParse({
    ...raw,
    isPublic: raw.isPublic === "on",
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

  // Publishing is separately permissioned from drafting.
  if (data.publishNow && !user.permissions.has("announcements.publish")) {
    return {
      ok: false,
      message:
        "You can save this as a draft, but publishing requires the announcements.publish permission.",
    };
  }

  const base = slugify(data.title);
  let slug = base;
  let n = 1;
  while (await prisma.announcement.findUnique({ where: { slug }, select: { id: true } })) {
    n += 1;
    slug = `${base}-${n}`;
  }

  const publishedAt = data.publishNow ? new Date() : null;

  const announcement = await prisma.announcement.create({
    data: {
      slug,
      title: data.title,
      summary: data.summary || null,
      content: data.content,
      priority: data.priority,
      category: data.category,
      audienceScope: data.audienceScope,
      isPublic: data.isPublic,
      isPinned: data.isPinned,
      publishedAt,
      authorId: user.id,
    },
  });

  await writeAudit({
    userId: user.id,
    action: data.publishNow ? "PUBLISH" : "CREATE",
    entityType: "Announcement",
    entityId: announcement.id,
    entityLabel: announcement.title,
    description: data.publishNow
      ? `${user.name} published the notice "${announcement.title}" (${data.priority.toLowerCase()})`
      : `${user.name} drafted the notice "${announcement.title}"`,
  });

  if (data.publishNow) {
    const userIds = await resolveAudience(data.audienceScope);
    const url = absoluteUrl(`/portal/announcements/${slug}`);
    const sendEmail = data.priority === "URGENT" || data.priority === "IMPORTANT";
    const template = emailTemplates.announcementPublished(
      data.title,
      data.summary ?? "",
      url,
    );

    await notify({
      userIds,
      type: "ANNOUNCEMENT_PUBLISHED",
      title: data.title,
      body: data.summary ?? undefined,
      actionUrl: `/portal/announcements/${slug}`,
      entityType: "Announcement",
      entityId: announcement.id,
      email: sendEmail
        ? { subject: template.subject, html: template.html }
        : undefined,
    });
  }

  revalidatePath("/admin/announcements");
  revalidatePath("/portal/announcements");
  if (data.isPublic) {
    revalidateTag("announcements");
    revalidatePath("/news");
  }

  redirect("/admin/announcements");
}
