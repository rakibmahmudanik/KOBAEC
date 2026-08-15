"use client";

import * as React from "react";
import { useActionState } from "react";

import { startAdminConversation, type MessageActionState } from "@/actions/messages";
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
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: MessageActionState = { ok: false };

export function NewMessageDialog({ trigger }: { trigger: React.ReactNode }) {
  const [state, formAction] = useActionState(startAdminConversation, initialState);

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form action={formAction}>
          <DialogHeader>
            <DialogTitle>Message the KOBAEC secretariat</DialogTitle>
            <DialogDescription>
              Goes to the administration team rather than one named person, so it is picked
              up even when staff are away.
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-4">
            {state.message && <Alert variant="destructive">{state.message}</Alert>}

            <Field label="Subject" htmlFor="subject" required error={state.errors?.subject}>
              <Input
                id="subject"
                name="subject"
                required
                placeholder="Question about membership renewal"
              />
            </Field>

            <Field label="Message" htmlFor="body" required error={state.errors?.body}>
              <Textarea id="body" name="body" rows={6} required />
            </Field>
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton pendingLabel="Sending…">Send message</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
