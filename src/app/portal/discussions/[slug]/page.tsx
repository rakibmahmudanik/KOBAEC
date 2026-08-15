import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pin, Lock, Download, MessageCircle, Eye } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { recordDiscussionView } from "@/actions/discussions";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { CommentForm, CommentActions } from "@/app/portal/discussions/[slug]/comment-form";
import { ModerationBar } from "@/app/portal/discussions/[slug]/moderation-bar";
import {
  initials,
  relativeTime,
  formatDateTime,
  formatBytes,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Discussion" };
export const dynamic = "force-dynamic";

export default async function DiscussionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireAuth();
  const { slug } = await params;

  const discussion = await prisma.discussion.findFirst({
    where: { slug, deletedAt: null },
    include: {
      category: { select: { name: true, slug: true } },
      author: {
        select: { id: true, name: true, agency: { select: { name: true } } },
      },
      attachments: {
        where: { deletedAt: null },
        select: { id: true, fileKey: true, fileName: true, fileSize: true },
      },
      comments: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: { id: true, name: true, agency: { select: { name: true } } },
          },
        },
      },
    },
  });

  if (!discussion) notFound();

  void recordDiscussionView(discussion.id);

  const canModerate = user.permissions.has("discussions.moderate");
  const canReply = user.permissions.has("discussions.post") && !discussion.isLocked;

  // Top-level comments first; replies nest one level under their parent.
  const topLevel = discussion.comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, typeof discussion.comments>();
  for (const comment of discussion.comments) {
    if (comment.parentId) {
      const list = repliesByParent.get(comment.parentId) ?? [];
      list.push(comment);
      repliesByParent.set(comment.parentId, list);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/portal/discussions"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All discussions
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {discussion.isPinned && (
          <Badge variant="secondary">
            <Pin className="size-3" aria-hidden="true" />
            Pinned
          </Badge>
        )}
        {discussion.isLocked && (
          <Badge variant="neutral">
            <Lock className="size-3" aria-hidden="true" />
            Locked
          </Badge>
        )}
        <Link href={`/portal/discussions?category=${discussion.category.slug}`}>
          <Badge variant="outline">{discussion.category.name}</Badge>
        </Link>
      </div>

      <PageHeader
        title={discussion.title}
        description={`${discussion.author.agency?.name ?? discussion.author.name} · ${relativeTime(discussion.createdAt)}`}
        actions={
          canModerate ? (
            <ModerationBar
              discussionId={discussion.id}
              isPinned={discussion.isPinned}
              isLocked={discussion.isLocked}
              title={discussion.title}
            />
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-6">
          <div className="flex gap-3">
            <Avatar className="size-10 shrink-0">
              <AvatarFallback>{initials(discussion.author.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {discussion.author.agency?.name ?? discussion.author.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(discussion.createdAt)}
              </p>
            </div>
          </div>

          <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">
            {discussion.body}
          </div>

          {discussion.attachments.length > 0 && (
            <ul className="mt-5 space-y-2 border-t border-border pt-4">
              {discussion.attachments.map((file) => (
                <li key={file.id}>
                  <a
                    href={`/api/files/${file.fileKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
                  >
                    <Download className="size-4 text-muted-foreground" aria-hidden="true" />
                    {file.fileName}
                    <span className="text-xs text-muted-foreground">
                      {formatBytes(file.fileSize)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-5 flex items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <MessageCircle className="size-3.5" aria-hidden="true" />
              {discussion.replyCount} {discussion.replyCount === 1 ? "reply" : "replies"}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="size-3.5" aria-hidden="true" />
              {discussion.viewCount} views
            </span>
          </p>
        </CardContent>
      </Card>

      {/* ── Replies ─────────────────────────────────────────────────────── */}
      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Replies ({discussion.comments.length})
        </h2>

        {discussion.comments.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              No replies yet.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-3">
            {topLevel.map((comment) => (
              <li key={comment.id}>
                <Comment
                  comment={comment}
                  currentUserId={user.id}
                  canModerate={canModerate}
                  canReply={canReply}
                  discussionId={discussion.id}
                />

                {(repliesByParent.get(comment.id) ?? []).length > 0 && (
                  <ul className="ml-6 mt-3 space-y-3 border-l-2 border-border pl-4">
                    {repliesByParent.get(comment.id)!.map((reply) => (
                      <li key={reply.id}>
                        <Comment
                          comment={reply}
                          currentUserId={user.id}
                          canModerate={canModerate}
                          canReply={false}
                          discussionId={discussion.id}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── Composer ────────────────────────────────────────────────────── */}
      <section className="mt-6">
        {discussion.isLocked ? (
          <Alert variant="info" title="This discussion is locked">
            A moderator has closed it to new replies. The content stays visible for
            reference.
          </Alert>
        ) : canReply ? (
          <CommentForm discussionId={discussion.id} />
        ) : (
          <Alert variant="info">
            Your account does not have permission to post replies.
          </Alert>
        )}
      </section>
    </div>
  );
}

function Comment({
  comment,
  currentUserId,
  canModerate,
  canReply,
  discussionId,
}: {
  comment: {
    id: string;
    body: string;
    createdAt: Date;
    author: { id: string; name: string; agency: { name: string } | null };
  };
  currentUserId: string;
  canModerate: boolean;
  canReply: boolean;
  discussionId: string;
}) {
  const canRemove = canModerate || comment.author.id === currentUserId;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex gap-3">
          <Avatar className="size-8 shrink-0">
            <AvatarFallback>{initials(comment.author.name)}</AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-foreground">
                {comment.author.agency?.name ?? comment.author.name}
              </span>
              <time
                className="text-muted-foreground"
                dateTime={comment.createdAt.toISOString()}
              >
                {relativeTime(comment.createdAt)}
              </time>
            </p>

            <div className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">
              {comment.body}
            </div>

            <CommentActions
              commentId={comment.id}
              discussionId={discussionId}
              canRemove={canRemove}
              canReply={canReply}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
