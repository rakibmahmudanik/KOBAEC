import type { Metadata } from "next";
import Link from "next/link";
import { Vote as VoteIcon, Plus, Users } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Voting" };
export const dynamic = "force-dynamic";

export default async function AdminVotesPage() {
  const user = await requirePermission("votes.view");

  const votes = await prisma.vote.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      question: true,
      type: true,
      status: true,
      startsAt: true,
      endsAt: true,
      isAnonymous: true,
      quorumPercent: true,
      createdBy: { select: { name: true } },
      _count: { select: { eligibility: true, responses: true } },
    },
  });

  // Turnout comes from eligibility rows, which stay accurate for anonymous votes.
  const votedCounts = await prisma.voteEligibility.groupBy({
    by: ["voteId"],
    where: { voteId: { in: votes.map((v) => v.id) }, hasVoted: true },
    _count: true,
  });
  const votedByVote = new Map(votedCounts.map((v) => [v.voteId, v._count]));

  return (
    <>
      <PageHeader
        title="Voting"
        description="Policy votes, resolutions, executive elections and surveys. One ballot per member agency."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Voting" }]}
        actions={
          user.permissions.has("votes.manage") ? (
            <Button asChild>
              <Link href="/admin/votes/new">
                <Plus className="size-4" />
                Create a vote
              </Link>
            </Button>
          ) : undefined
        }
      />

      {votes.length === 0 ? (
        <EmptyState
          icon={VoteIcon}
          title="No votes yet"
          description="Create a vote to put a policy, resolution or election to the membership."
          action={
            user.permissions.has("votes.manage") ? (
              <Button asChild size="sm">
                <Link href="/admin/votes/new">Create a vote</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {votes.map((vote) => {
            const voted = votedByVote.get(vote.id) ?? 0;
            const participation =
              vote._count.eligibility > 0
                ? Math.round((voted / vote._count.eligibility) * 100)
                : 0;
            const quorumMet = participation >= vote.quorumPercent;

            return (
              <li key={vote.id}>
                <Link href={`/admin/votes/${vote.id}`} className="group block">
                  <Card className="transition-shadow group-hover:shadow-md">
                    <CardContent className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{humanizeEnum(vote.type)}</Badge>
                        <StatusBadge status={vote.status} />
                        {vote.isAnonymous && <Badge variant="secondary">Anonymous</Badge>}
                        {vote.quorumPercent > 0 && (
                          <Badge variant={quorumMet ? "success" : "warning"}>
                            Quorum {vote.quorumPercent}% {quorumMet ? "met" : "not met"}
                          </Badge>
                        )}
                        <span className="ml-auto text-xs text-muted-foreground">
                          {vote.status === "OPEN"
                            ? `closes ${relativeTime(vote.endsAt)}`
                            : formatDate(vote.endsAt)}
                        </span>
                      </div>

                      <h3 className="mt-2 font-semibold group-hover:text-primary">
                        {vote.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {vote.question}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Users className="size-3.5" aria-hidden="true" />
                          {voted} of {vote._count.eligibility} voted ({participation}%)
                        </span>
                        <span>Created by {vote.createdBy.name}</span>
                      </div>

                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={
                            quorumMet
                              ? "h-full rounded-full bg-emerald-500"
                              : "h-full rounded-full bg-amber-500"
                          }
                          style={{ width: `${participation}%` }}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
