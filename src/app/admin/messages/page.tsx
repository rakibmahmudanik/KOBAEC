import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { listConversations } from "@/actions/messages";
import { PageHeader } from "@/components/shared/page-header";
import { ConversationList, ArchiveToggleLink } from "@/components/shared/conversation-list";
import { NewAdminMessageDialog } from "@/app/admin/messages/new-admin-message-dialog";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const user = await requirePermission("messages.send");
  const { archived } = await searchParams;
  const showArchived = archived === "1";

  const [conversations, agencies] = await Promise.all([
    listConversations(user.id, showArchived),
    prisma.agency.findMany({
      where: { deletedAt: null, status: { in: ["ACTIVE", "SUSPENDED"] } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        membershipId: true,
        owner: { select: { id: true, name: true } },
      },
    }),
  ]);

  // Only agencies with a live owner account can receive a message.
  const recipients = agencies
    .filter((a) => a.owner)
    .map((a) => ({
      userId: a.owner!.id,
      label: `${a.name} — ${a.owner!.name}`,
      membershipId: a.membershipId ?? "",
    }));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={showArchived ? "Archived messages" : "Messages"}
        description="Correspondence with member agencies. Retained as organisational records."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Messages" }]}
        actions={
          <NewAdminMessageDialog
            recipients={recipients}
            canBroadcast={user.permissions.has("messages.broadcast")}
            trigger={
              <Button>
                <Plus className="size-4" />
                New message
              </Button>
            }
          />
        }
      />

      <div className="mb-4">
        <ArchiveToggleLink archived={showArchived} basePath="/admin/messages" />
      </div>

      <ConversationList
        conversations={conversations}
        basePath="/admin/messages"
        emptyTitle={showArchived ? "Nothing archived" : "No conversations"}
        emptyDescription={
          showArchived
            ? "Conversations you archive appear here."
            : "Messages from member agencies land here, and you can start one from the button above."
        }
      />
    </div>
  );
}
