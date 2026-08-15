import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Archive, Building2 } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { getConversation, markConversationRead } from "@/actions/messages";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/shared/page-header";
import { ConversationView } from "@/components/shared/conversation-view";
import { ArchiveButton } from "@/components/shared/archive-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Conversation" };
export const dynamic = "force-dynamic";

export default async function AdminConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("messages.send");
  const { id } = await params;

  const conversation = await getConversation(id, user.id);
  if (!conversation) notFound();

  await markConversationRead(id);

  const counterpart = conversation.members.find((m) => m.userId !== user.id);

  // Link through to the member record so an admin can act on what they read.
  const agency = counterpart?.user.agency
    ? await prisma.agency.findFirst({
        where: { name: counterpart.user.agency.name, deletedAt: null },
        select: { id: true, name: true, membershipId: true },
      })
    : null;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/messages"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All messages
      </Link>

      <PageHeader
        title={conversation.subject ?? counterpart?.user.name ?? "Conversation"}
        description={
          agency
            ? `${agency.name} · ${agency.membershipId}`
            : (counterpart?.user.name ?? undefined)
        }
        actions={
          <>
            {agency && (
              <Button asChild variant="outline">
                <Link href={`/admin/members/${agency.id}`}>
                  <Building2 className="size-4" />
                  Member record
                </Link>
              </Button>
            )}
            <ArchiveButton conversationId={conversation.id}>
              <Archive className="size-4" />
              Archive
            </ArchiveButton>
          </>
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
