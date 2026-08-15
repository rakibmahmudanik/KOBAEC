"use client";

import * as React from "react";
import { useActionState, useState } from "react";
import { Search, X } from "lucide-react";

import { startMemberConversation, type MessageActionState } from "@/actions/messages";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MessageActionState = { ok: false };

export type Recipient = { userId: string; label: string; membershipId: string };

export function NewAdminMessageDialog({
  recipients,
  canBroadcast,
  trigger,
}: {
  recipients: Recipient[];
  canBroadcast: boolean;
  trigger: React.ReactNode;
}) {
  const [state, formAction] = useActionState(startMemberConversation, initialState);
  const [selected, setSelected] = useState<Recipient[]>([]);
  const [query, setQuery] = useState("");

  const available = recipients.filter(
    (r) =>
      !selected.some((s) => s.userId === r.userId) &&
      (query === "" ||
        r.label.toLowerCase().includes(query.toLowerCase()) ||
        r.membershipId.toLowerCase().includes(query.toLowerCase())),
  );

  function add(recipient: Recipient) {
    // Without broadcast permission, selecting a second recipient replaces the first
    // rather than silently failing at the server.
    setSelected(canBroadcast ? [...selected, recipient] : [recipient]);
    setQuery("");
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form action={formAction}>
          <input
            type="hidden"
            name="recipientIds"
            value={selected.map((s) => s.userId).join(",")}
          />

          <DialogHeader>
            <DialogTitle>New message to member agencies</DialogTitle>
            <DialogDescription>
              {canBroadcast
                ? "Each agency receives its own private thread, so replies stay separate."
                : "You can message one agency at a time. Broadcasting requires the messages.broadcast permission."}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-4">
            {state.message && <Alert variant="destructive">{state.message}</Alert>}

            <div>
              <p className="mb-1.5 text-sm font-medium">
                Recipients
                <span className="ml-0.5 text-destructive" aria-hidden="true">
                  *
                </span>
              </p>

              {selected.length > 0 && (
                <ul className="mb-2 flex flex-wrap gap-1.5">
                  {selected.map((recipient) => (
                    <li key={recipient.userId}>
                      <Badge variant="secondary" className="gap-1 pr-1">
                        {recipient.label}
                        <button
                          type="button"
                          aria-label={`Remove ${recipient.label}`}
                          onClick={() =>
                            setSelected(
                              selected.filter((s) => s.userId !== recipient.userId),
                            )
                          }
                          className="rounded p-0.5 hover:bg-black/10"
                        >
                          <X className="size-3" />
                        </button>
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}

              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search agencies by name or membership ID…"
                  aria-label="Search agencies"
                  className="pl-9"
                />
              </div>

              {query && (
                <ul className="mt-1.5 max-h-44 overflow-y-auto rounded-lg border border-border">
                  {available.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted-foreground">
                      No matching agencies
                    </li>
                  ) : (
                    available.slice(0, 25).map((recipient) => (
                      <li key={recipient.userId}>
                        <button
                          type="button"
                          onClick={() => add(recipient)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                        >
                          <span className="min-w-0 flex-1 truncate">{recipient.label}</span>
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {recipient.membershipId}
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}

              {state.errors?.recipientIds && (
                <p className="mt-1.5 text-xs font-medium text-destructive" role="alert">
                  {state.errors.recipientIds[0]}
                </p>
              )}
            </div>

            <Field label="Subject" htmlFor="subject" required error={state.errors?.subject}>
              <Input id="subject" name="subject" required />
            </Field>

            <Field label="Message" htmlFor="body" required error={state.errors?.body}>
              <Textarea id="body" name="body" rows={6} required />
            </Field>

            {selected.length > 1 && (
              <Alert variant="warning">
                This creates {selected.length} separate conversations — one per agency.
              </Alert>
            )}
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton disabled={selected.length === 0} pendingLabel="Sending…">
              Send{selected.length > 1 ? ` to ${selected.length} agencies` : ""}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
