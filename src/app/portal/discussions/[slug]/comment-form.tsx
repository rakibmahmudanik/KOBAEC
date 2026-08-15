"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Reply, Trash2 } from "lucide-react";

import {
  addComment,
  removeComment,
  type DiscussionActionState,
} from "@/actions/discussions";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: DiscussionActionState = { ok: false };

export function CommentForm({
  discussionId,
  parentId,
  onDone,
  compact = false,
}: {
  discussionId: string;
  parentId?: string;
  onDone?: () => void;
  compact?: boolean;
}) {
  const [state, formAction] = useActionState(addComment, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      onDone?.();
    }
  }, [state, onDone]);

  const body = (
    <form ref={formRef} action={formAction} className="space-y-3">
      <input type="hidden" name="discussionId" value={discussionId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}

      {state.message && !state.ok && <Alert variant="destructive">{state.message}</Alert>}

      <Textarea
        name="body"
        rows={compact ? 3 : 4}
        required
        placeholder={parentId ? "Write a reply…" : "Add to the discussion…"}
        aria-label={parentId ? "Reply" : "Comment"}
        aria-invalid={Boolean(state.errors?.body)}
      />

      {state.errors?.body && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {state.errors.body[0]}
        </p>
      )}

      <div className="flex gap-2">
        <SubmitButton size={compact ? "sm" : "default"} pendingLabel="Posting…">
          {parentId ? "Post reply" : "Post comment"}
        </SubmitButton>
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );

  if (compact) return body;

  return (
    <Card>
      <CardContent className="p-4">{body}</CardContent>
    </Card>
  );
}

export function CommentActions({
  commentId,
  discussionId,
  canRemove,
  canReply,
}: {
  commentId: string;
  discussionId: string;
  canRemove: boolean;
  canReply: boolean;
}) {
  const [replying, setReplying] = useState(false);
  const [state, formAction] = useActionState(removeComment, initialState);

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  if (!canRemove && !canReply) return null;

  return (
    <>
      <div className="mt-2 flex items-center gap-1">
        {canReply && !replying && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto px-2 py-1 text-xs"
            onClick={() => setReplying(true)}
          >
            <Reply className="size-3" />
            Reply
          </Button>
        )}

        {canRemove && (
          <form action={formAction}>
            <input type="hidden" name="commentId" value={commentId} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="h-auto px-2 py-1 text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-3" />
              Remove
            </Button>
          </form>
        )}
      </div>

      {replying && (
        <div className="mt-3">
          <CommentForm
            discussionId={discussionId}
            parentId={commentId}
            compact
            onDone={() => setReplying(false)}
          />
        </div>
      )}
    </>
  );
}
