"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";
import { uploadFile } from "@/lib/storage";
import { notify, resolveAudience } from "@/lib/notifications";
import { writeAudit } from "@/lib/audit";
import { fieldErrors } from "@/lib/validations";

export type MessageActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const newConversationSchema = z.object({
  subject: z.string().trim().min(3, "Enter a subject"),
  body: z.string().trim().min(1, "Enter a message"),
  recipientIds: z.string().optional(),
});

const replySchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().trim().min(1, "Enter a message"),
});

/**
 * Confirms the caller is a participant. Every read and write in this module
 * routes through here — conversation IDs are guessable enough that membership
 * must be proven, not assumed.
 */
async function assertMember(conversationId: string, userId: string) {
  const membership = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    select: { id: true },
  });
  if (!membership) redirect("/unauthorized");
  return membership;
}

/**
 * Member → KOBAEC. Creates a MEMBER_TO_ADMIN thread addressed to the
 * secretariat rather than to a named individual, so cover is maintained when
 * staff change.
 */
export async function startAdminConversation(
  _prev: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const user = await requireAuth();

  const parsed = newConversationSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const adminIds = await resolveAudience("ADMINS_ONLY");
  if (adminIds.length === 0) {
    return {
      ok: false,
      message: "No administrator account is available to receive messages.",
    };
  }

  const conversation = await prisma.$transaction(async (tx) => {
    const created = await tx.conversation.create({
      data: {
        type: "MEMBER_TO_ADMIN",
        subject: parsed.data.subject,
        lastMessageAt: new Date(),
        members: {
          create: [
            { userId: user.id, lastReadAt: new Date() },
            ...adminIds.map((id) => ({ userId: id })),
          ],
        },
      },
    });

    await tx.message.create({
      data: { conversationId: created.id, senderId: user.id, body: parsed.data.body },
    });

    return created;
  });

  await notify({
    userIds: adminIds,
    type: "MESSAGE_RECEIVED",
    title: `New message from ${user.agency?.name ?? user.name}`,
    body: parsed.data.subject,
    actionUrl: `/admin/messages/${conversation.id}`,
    entityType: "Conversation",
    entityId: conversation.id,
  });

  revalidatePath("/portal/messages");
  redirect(`/portal/messages/${conversation.id}`);
}

/**
 * Staff → one or more member agencies. Each recipient gets a separate thread
 * so replies stay private between that agency and KOBAEC.
 */
export async function startMemberConversation(
  _prev: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const user = await requireAuth();

  if (!isStaffRole(user.systemRole) || !user.permissions.has("messages.send")) {
    return { ok: false, message: "You cannot start conversations with members." };
  }

  const parsed = newConversationSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const recipientIds = (parsed.data.recipientIds ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (recipientIds.length === 0) {
    return { ok: false, errors: { recipientIds: ["Select at least one recipient"] } };
  }

  const broadcast = recipientIds.length > 1;
  if (broadcast && !user.permissions.has("messages.broadcast")) {
    return {
      ok: false,
      message:
        "Messaging more than one agency at a time requires the messages.broadcast permission.",
    };
  }

  const recipients = await prisma.user.findMany({
    where: { id: { in: recipientIds }, deletedAt: null, status: "ACTIVE" },
    select: { id: true },
  });

  let firstId = "";

  for (const recipient of recipients) {
    const conversation = await prisma.$transaction(async (tx) => {
      const created = await tx.conversation.create({
        data: {
          type: "DIRECT",
          subject: parsed.data.subject,
          lastMessageAt: new Date(),
          members: {
            create: [
              { userId: user.id, lastReadAt: new Date() },
              { userId: recipient.id },
            ],
          },
        },
      });

      await tx.message.create({
        data: { conversationId: created.id, senderId: user.id, body: parsed.data.body },
      });

      return created;
    });

    if (!firstId) firstId = conversation.id;

    await notify({
      userIds: [recipient.id],
      type: "MESSAGE_RECEIVED",
      title: `Message from KOBAEC: ${parsed.data.subject}`,
      body: parsed.data.body.slice(0, 160),
      actionUrl: `/portal/messages/${conversation.id}`,
      entityType: "Conversation",
      entityId: conversation.id,
    });
  }

  if (broadcast) {
    await writeAudit({
      userId: user.id,
      action: "CREATE",
      entityType: "Conversation",
      entityLabel: parsed.data.subject,
      description: `${user.name} messaged ${recipients.length} member agencies: "${parsed.data.subject}"`,
    });
  }

  revalidatePath("/admin/messages");
  redirect(`/admin/messages/${firstId}`);
}

export async function sendReply(
  _prev: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const user = await requireAuth();

  const parsed = replySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const { conversationId, body } = parsed.data;
  await assertMember(conversationId, user.id);

  const message = await prisma.message.create({
    data: { conversationId, senderId: user.id, body },
  });

  // Optional attachment; failure must not lose the message itself.
  const file = formData.get("attachment");
  if (file instanceof File && file.size > 0) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`messages/${conversationId}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          messageId: message.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[messages] attachment upload failed", error);
    }
  }

  const others = await prisma.conversationMember.findMany({
    where: { conversationId, userId: { not: user.id } },
    select: { userId: true },
  });

  await prisma.$transaction([
    prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    }),
    prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId: user.id } },
      data: { lastReadAt: new Date() },
    }),
  ]);

  await notify({
    userIds: others.map((o) => o.userId),
    type: "MESSAGE_RECEIVED",
    title: `New message from ${user.name}`,
    body: body.slice(0, 160),
    actionUrl: isStaffRole(user.systemRole)
      ? `/portal/messages/${conversationId}`
      : `/admin/messages/${conversationId}`,
    entityType: "Conversation",
    entityId: conversationId,
  });

  revalidatePath(`/portal/messages/${conversationId}`);
  revalidatePath(`/admin/messages/${conversationId}`);

  return { ok: true };
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const user = await requireAuth();
  await assertMember(conversationId, user.id);

  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    data: { lastReadAt: new Date() },
  });
}

export async function toggleArchive(
  _prev: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const user = await requireAuth();
  const conversationId = String(formData.get("conversationId") ?? "");

  const membership = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    select: { isArchived: true },
  });
  if (!membership) redirect("/unauthorized");

  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    data: { isArchived: !membership.isArchived },
  });

  revalidatePath("/portal/messages");
  revalidatePath("/admin/messages");

  return {
    ok: true,
    message: membership.isArchived ? "Conversation restored." : "Conversation archived.",
  };
}

// ── Queries ────────────────────────────────────────────────────────────────

/** Conversation list with unread counts, scoped to the caller. */
export async function listConversations(userId: string, archived = false) {
  const memberships = await prisma.conversationMember.findMany({
    where: {
      userId,
      isArchived: archived,
      conversation: { deletedAt: null },
    },
    orderBy: { conversation: { lastMessageAt: "desc" } },
    select: {
      lastReadAt: true,
      conversation: {
        select: {
          id: true,
          type: true,
          subject: true,
          lastMessageAt: true,
          members: {
            where: { userId: { not: userId } },
            select: {
              user: {
                select: { id: true, name: true, agency: { select: { name: true } } },
              },
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { body: true, createdAt: true, sender: { select: { name: true } } },
          },
        },
      },
    },
  });

  if (memberships.length === 0) return [];

  const unreadRows = await prisma.$queryRaw<{ conversationId: string; count: bigint }[]>`
    SELECT m."conversationId", COUNT(m.id)::bigint AS count
    FROM messages m
    JOIN conversation_members cm ON cm."conversationId" = m."conversationId"
    WHERE cm."userId" = ${userId}
      AND cm."isArchived" = ${archived}
      AND m."deletedAt" IS NULL
      AND m."senderId" <> ${userId}
      AND (cm."lastReadAt" IS NULL OR m."createdAt" > cm."lastReadAt")
    GROUP BY m."conversationId"
  `;
  const unreadByConversation = new Map(
    unreadRows.map((r) => [r.conversationId, Number(r.count)]),
  );

  return memberships.map((m) => ({
    id: m.conversation.id,
    type: m.conversation.type,
    subject: m.conversation.subject,
    lastMessageAt: m.conversation.lastMessageAt,
    participants: m.conversation.members.map((p) => p.user),
    latest: m.conversation.messages[0] ?? null,
    unread: unreadByConversation.get(m.conversation.id) ?? 0,
  }));
}

export async function totalUnreadMessages(userId: string): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(m.id)::bigint AS count
    FROM messages m
    JOIN conversation_members cm ON cm."conversationId" = m."conversationId"
    JOIN conversations c ON c.id = cm."conversationId"
    WHERE cm."userId" = ${userId}
      AND cm."isArchived" = false
      AND c."deletedAt" IS NULL
      AND m."deletedAt" IS NULL
      AND m."senderId" <> ${userId}
      AND (cm."lastReadAt" IS NULL OR m."createdAt" > cm."lastReadAt")
  `;

  return Number(rows[0]?.count ?? 0);
}

export async function getConversation(conversationId: string, userId: string) {
  await assertMember(conversationId, userId);

  return prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      type: true,
      subject: true,
      members: {
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              systemRole: true,
              agency: { select: { name: true } },
            },
          },
        },
      },
      messages: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          body: true,
          createdAt: true,
          sender: { select: { id: true, name: true, systemRole: true } },
          attachments: {
            where: { deletedAt: null },
            select: { id: true, fileKey: true, fileName: true, fileSize: true },
          },
        },
      },
    },
  });
}
