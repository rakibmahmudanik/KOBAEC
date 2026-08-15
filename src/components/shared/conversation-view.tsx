"use client";

import { useActionState, useEffect, useRef } from "react";
import { Paperclip, Send, Download } from "lucide-react";

import { sendReply, type MessageActionState } from "@/actions/messages";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/shared/confirmation-dialog";
import { cn, initials, formatDateTime, formatBytes, humanizeEnum } from "@/lib/utils";

const initialState: MessageActionState = { ok: false };

export type ConversationMessage = {
  id: string;
  body: string;
  createdAt: Date | string;
  sender: { id: string; name: string; systemRole: string };
  attachments: { id: string; fileKey: string; fileName: string; fileSize: number }[];
};

export function ConversationView({
  conversationId,
  messages,
  currentUserId,
}: {
  conversationId: string;
  messages: ConversationMessage[];
  currentUserId: string;
}) {
  const [state, formAction] = useActionState(sendReply, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Clear the composer once the server confirms the send.
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-4">
        {messages.map((message) => {
          const isMine = message.sender.id === currentUserId;

          return (
            <div
              key={message.id}
              className={cn("flex gap-3", isMine && "flex-row-reverse")}
            >
              <Avatar className="mt-0.5 size-8 shrink-0">
                <AvatarFallback>{initials(message.sender.name)}</AvatarFallback>
              </Avatar>

              <div className={cn("min-w-0 max-w-[85%]", isMine && "items-end text-right")}>
                <p
                  className={cn(
                    "flex flex-wrap items-center gap-2 text-xs text-muted-foreground",
                    isMine && "justify-end",
                  )}
                >
                  <span className="font-medium text-foreground">
                    {isMine ? "You" : message.sender.name}
                  </span>
                  {!isMine && (
                    <Badge variant="neutral">
                      {humanizeEnum(message.sender.systemRole)}
                    </Badge>
                  )}
                  <time dateTime={new Date(message.createdAt).toISOString()}>
                    {formatDateTime(message.createdAt)}
                  </time>
                </p>

                <div
                  className={cn(
                    "mt-1.5 inline-block whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-left text-sm",
                    isMine
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card",
                  )}
                >
                  {message.body}
                </div>

                {message.attachments.length > 0 && (
                  <ul className={cn("mt-2 space-y-1.5", isMine && "flex flex-col items-end")}>
                    {message.attachments.map((file) => (
                      <li key={file.id}>
                        <a
                          href={`/api/files/${file.fileKey}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-accent"
                        >
                          <Download className="size-3.5 text-muted-foreground" aria-hidden="true" />
                          <span className="max-w-[200px] truncate">{file.fileName}</span>
                          <span className="text-muted-foreground">
                            {formatBytes(file.fileSize)}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <Card className="sticky bottom-0">
        <CardContent className="p-4">
          <form ref={formRef} action={formAction} className="space-y-3">
            <input type="hidden" name="conversationId" value={conversationId} />

            <Textarea
              name="body"
              rows={3}
              required
              placeholder="Write a reply…"
              aria-label="Reply"
              aria-invalid={Boolean(state.errors?.body)}
            />

            {state.errors?.body && (
              <p className="text-xs font-medium text-destructive" role="alert">
                {state.errors.body[0]}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                <Paperclip className="size-4" aria-hidden="true" />
                Attach a file
                <input
                  type="file"
                  name="attachment"
                  className="sr-only"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                />
              </label>

              <SubmitButton className="ml-auto" pendingLabel="Sending…">
                <Send className="size-4" />
                Send
              </SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
