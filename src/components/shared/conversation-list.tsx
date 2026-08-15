import Link from "next/link";
import { MessagesSquare, Archive } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { cn, initials, relativeTime, humanizeEnum } from "@/lib/utils";

export type ConversationSummary = {
  id: string;
  type: string;
  subject: string | null;
  lastMessageAt: Date | string | null;
  participants: { id: string; name: string; agency: { name: string } | null }[];
  latest: { body: string; createdAt: Date | string; sender: { name: string } } | null;
  unread: number;
};

export function ConversationList({
  conversations,
  basePath,
  activeId,
  emptyTitle = "No conversations",
  emptyDescription,
  emptyAction,
}: {
  conversations: ConversationSummary[];
  basePath: string;
  activeId?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}) {
  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        compact
      />
    );
  }

  return (
    <ul className="space-y-2">
      {conversations.map((conversation) => {
        // A thread with the secretariat has no single counterpart to name.
        const label =
          conversation.type === "MEMBER_TO_ADMIN"
            ? "KOBAEC Secretariat"
            : (conversation.participants[0]?.agency?.name ??
              conversation.participants[0]?.name ??
              "Conversation");

        const isActive = conversation.id === activeId;

        return (
          <li key={conversation.id}>
            <Link href={`${basePath}/${conversation.id}`} className="block">
              <Card
                className={cn(
                  "transition-colors hover:bg-accent",
                  isActive && "border-primary",
                  conversation.unread > 0 && "border-l-[3px] border-l-primary",
                )}
              >
                <CardContent className="flex gap-3 p-4">
                  <Avatar className="mt-0.5 size-9 shrink-0">
                    <AvatarFallback>{initials(label)}</AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p
                        className={cn(
                          "min-w-0 flex-1 truncate text-sm",
                          conversation.unread > 0 ? "font-semibold" : "font-medium",
                        )}
                      >
                        {label}
                      </p>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {relativeTime(conversation.lastMessageAt)}
                      </span>
                    </div>

                    {conversation.subject && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {conversation.subject}
                      </p>
                    )}

                    <div className="mt-1 flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                        {conversation.latest
                          ? `${conversation.latest.sender.name}: ${conversation.latest.body}`
                          : "No messages yet"}
                      </p>
                      {conversation.unread > 0 && (
                        <Badge variant="danger" className="shrink-0 px-1.5 py-0 text-[10px]">
                          {conversation.unread}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ArchiveToggleLink({
  archived,
  basePath,
}: {
  archived: boolean;
  basePath: string;
}) {
  return (
    <Link
      href={archived ? basePath : `${basePath}?archived=1`}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <Archive className="size-3.5" aria-hidden="true" />
      {archived ? "Back to inbox" : "View archived"}
    </Link>
  );
}

export { humanizeEnum };
