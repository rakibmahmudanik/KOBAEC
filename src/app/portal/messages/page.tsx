import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { listConversations } from "@/actions/messages";
import { PageHeader } from "@/components/shared/page-header";
import { ConversationList, ArchiveToggleLink } from "@/components/shared/conversation-list";
import { NewMessageDialog } from "@/app/portal/messages/new-message-dialog";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function PortalMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const user = await requireAuth();
  const { archived } = await searchParams;
  const showArchived = archived === "1";

  const conversations = await listConversations(user.id, showArchived);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={showArchived ? "Archived messages" : "Messages"}
        description="Private correspondence with the KOBAEC secretariat. All messages are retained as organisational records."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Messages" }]}
        actions={
          <NewMessageDialog
            trigger={
              <Button>
                <Plus className="size-4" />
                Message KOBAEC
              </Button>
            }
          />
        }
      />

      <div className="mb-4">
        <ArchiveToggleLink archived={showArchived} basePath="/portal/messages" />
      </div>

      <ConversationList
        conversations={conversations}
        basePath="/portal/messages"
        emptyTitle={showArchived ? "Nothing archived" : "No messages yet"}
        emptyDescription={
          showArchived
            ? "Conversations you archive appear here."
            : "Start a conversation with the secretariat about membership, compliance or any association matter."
        }
      />
    </div>
  );
}
