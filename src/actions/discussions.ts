"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { slugify } from "@/lib/utils";
import { uploadFile } from "@/lib/storage";
import { notify } from "@/lib/notifications";
import { writeAudit } from "@/lib/audit";
import { fieldErrors } from "@/lib/validations";

export type DiscussionActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const discussionSchema = z.object({
  categoryId: z.string().min(1, "Choose a category"),
  title: z.string().trim().min(5, "Give the discussion a clear title"),
  body: z.string().trim().min(10, "Write a bit more detail"),
});

const commentSchema = z.object({
  discussionId: z.string().min(1),
  parentId: z.string().optional(),
  body: z.string().trim().min(1, "Enter a reply"),
});

export async function createDiscussion(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const user = await requireAuth();

  if (!user.permissions.has("discussions.post")) {
    return { ok: false, message: "Your account cannot create discussion posts." };
  }

  const parsed = discussionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const base = slugify(parsed.data.title).slice(0, 60);
  let slug = base;
  let n = 1;
  while (await prisma.discussion.findUnique({ where: { slug }, select: { id: true } })) {
    n += 1;
    slug = `${base}-${n}`;
  }

  const discussion = await prisma.discussion.create({
    data: {
      categoryId: parsed.data.categoryId,
      authorId: user.id,
      title: parsed.data.title,
      slug,
      body: parsed.data.body,
      lastReplyAt: new Date(),
    },
  });

  const file = formData.get("attachment");
  if (file instanceof File && file.size > 0) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`discussions/${discussion.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          discussionId: discussion.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[discussions] attachment upload failed", error);
    }
  }

  revalidatePath("/portal/discussions");
  redirect(`/portal/discussions/${slug}`);
}

export async function addComment(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const user = await requireAuth();

  if (!user.permissions.has("discussions.post")) {
    return { ok: false, message: "Your account cannot post replies." };
  }

  const parsed = commentSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const discussion = await prisma.discussion.findFirst({
    where: { id: parsed.data.discussionId, deletedAt: null },
    select: { id: true, slug: true, title: true, isLocked: true, authorId: true },
  });

  if (!discussion) return { ok: false, message: "Discussion not found." };
  if (discussion.isLocked) {
    return { ok: false, message: "This discussion is locked and no longer accepts replies." };
  }

  await prisma.$transaction([
    prisma.discussionComment.create({
      data: {
        discussionId: discussion.id,
        authorId: user.id,
        parentId: parsed.data.parentId || null,
        body: parsed.data.body,
      },
    }),
    prisma.discussion.update({
      where: { id: discussion.id },
      data: { replyCount: { increment: 1 }, lastReplyAt: new Date() },
    }),
  ]);

  // Notify the thread author, unless they are the one replying.
  if (discussion.authorId !== user.id) {
    await notify({
      userIds: [discussion.authorId],
      type: "DISCUSSION_REPLY",
      title: `${user.name} replied to "${discussion.title}"`,
      body: parsed.data.body.slice(0, 160),
      actionUrl: `/portal/discussions/${discussion.slug}`,
      entityType: "Discussion",
      entityId: discussion.id,
    });
  }

  revalidatePath(`/portal/discussions/${discussion.slug}`);
  return { ok: true };
}

/** Pin, lock or remove — all require the moderation permission. */
export async function moderateDiscussion(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const user = await requireAuth();

  if (!user.permissions.has("discussions.moderate")) {
    return { ok: false, message: "You do not have moderation permission." };
  }

  const discussionId = String(formData.get("discussionId") ?? "");
  const action = String(formData.get("action") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  const discussion = await prisma.discussion.findUnique({
    where: { id: discussionId },
    select: { id: true, title: true, slug: true, isPinned: true, isLocked: true },
  });
  if (!discussion) return { ok: false, message: "Discussion not found." };

  let description = "";

  switch (action) {
    case "pin":
      await prisma.discussion.update({
        where: { id: discussionId },
        data: { isPinned: !discussion.isPinned },
      });
      description = `${user.name} ${discussion.isPinned ? "unpinned" : "pinned"} the discussion "${discussion.title}"`;
      break;

    case "lock":
      await prisma.discussion.update({
        where: { id: discussionId },
        data: { isLocked: !discussion.isLocked },
      });
      description = `${user.name} ${discussion.isLocked ? "unlocked" : "locked"} the discussion "${discussion.title}"`;
      break;

    case "remove":
      if (reason.length < 10) {
        return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
      }
      // Soft delete — moderation decisions must remain reviewable.
      await prisma.discussion.update({
        where: { id: discussionId },
        data: { deletedAt: new Date() },
      });
      description = `${user.name} removed the discussion "${discussion.title}". Reason: ${reason}`;
      break;

    default:
      return { ok: false, message: "Unknown moderation action." };
  }

  await writeAudit({
    userId: user.id,
    action: action === "remove" ? "DELETE" : "UPDATE",
    entityType: "Discussion",
    entityId: discussionId,
    entityLabel: discussion.title,
    description,
  });

  revalidatePath("/portal/discussions");
  revalidatePath("/admin/discussions");

  if (action === "remove") redirect("/portal/discussions");

  return { ok: true, message: "Discussion updated." };
}

export async function removeComment(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const user = await requireAuth();

  const commentId = String(formData.get("commentId") ?? "");
  const comment = await prisma.discussionComment.findUnique({
    where: { id: commentId },
    select: { id: true, authorId: true, discussion: { select: { slug: true } } },
  });
  if (!comment) return { ok: false, message: "Reply not found." };

  // Authors may delete their own reply; moderators may delete any.
  const isAuthor = comment.authorId === user.id;
  const isModerator = user.permissions.has("discussions.moderate");
  if (!isAuthor && !isModerator) {
    return { ok: false, message: "You cannot remove this reply." };
  }

  await prisma.discussionComment.update({
    where: { id: commentId },
    data: { deletedAt: new Date() },
  });

  if (isModerator && !isAuthor) {
    await writeAudit({
      userId: user.id,
      action: "DELETE",
      entityType: "DiscussionComment",
      entityId: commentId,
      description: `${user.name} removed a reply as a moderator`,
    });
  }

  revalidatePath(`/portal/discussions/${comment.discussion.slug}`);
  return { ok: true, message: "Reply removed." };
}

/** Bumps the view counter without blocking the render. */
export async function recordDiscussionView(discussionId: string): Promise<void> {
  await prisma.discussion
    .update({ where: { id: discussionId }, data: { viewCount: { increment: 1 } } })
    .catch(() => undefined);
}
