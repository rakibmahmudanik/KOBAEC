import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Archive } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { getConversation, markConversationRead } from "@/actions/messages";
import { PageHeader } from "@/components/shared/page-header";
import { ConversationView } from "@/components/shared/conversation-view";
import { ArchiveButton } from "@/components/shared/archive-button";
import { Badge } from "@/components/ui/badge";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Conversation" };
export const dynamic = "force-dynamic";

export default async function PortalConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;

  const conversation = await getConversation(id, user.id);
  if (!conversation) notFound();

  // Opening the thread clears its unread badge.
  await markConversationRead(id);

  const counterpart =
    conversation.type === "MEMBER_TO_ADMIN"
      ? "KOBAEC Secretariat"
      : (conversation.members.find((m) => m.userId !== user.id)?.user.name ??
        "Conversation");

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/portal/messages"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All messages
      </Link>

      <PageHeader
        title={conversation.subject ?? counterpart}
        description={`With ${counterpart}`}
        actions={
          <ArchiveButton conversationId={conversation.id}>
            <Archive className="size-4" />
            Archive
          </ArchiveButton>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {conversation.members.map((member) => (
          <Badge key={member.userId} variant="outline">
            {member.user.name}
            {member.user.agency ? ` · ${member.user.agency.name}` : ""}
            {member.userId !== user.id && ` · ${humanizeEnum(member.user.systemRole)}`}
          </Badge>
        ))}
      </div>

      <ConversationView
        conversationId={conversation.id}
        messages={conversation.messages}
        currentUserId={user.id}
      />
    </div>
  );
}
