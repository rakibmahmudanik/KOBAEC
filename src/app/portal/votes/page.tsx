import type { Metadata } from "next";
import Link from "next/link";
import { Vote as VoteIcon, Clock, CheckCircle2 } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Voting" };
export const dynamic = "force-dynamic";

export default async function PortalVotesPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;
  const canCast = user.permissions.has("votes.cast");

  const eligibility = await prisma.voteEligibility.findMany({
    where: { agencyId, vote: { deletedAt: null, status: { not: "DRAFT" } } },
    orderBy: { vote: { endsAt: "desc" } },
    select: {
      hasVoted: true,
      vote: {
        select: {
          id: true,
          title: true,
          question: true,
          type: true,
          status: true,
          startsAt: true,
          endsAt: true,
          isAnonymous: true,
          resultVisibility: true,
        },
      },
    },
  });

  const now = new Date();
  const open = eligibility.filter(
    (e) => e.vote.status === "OPEN" && e.vote.endsAt >= now,
  );
  const closed = eligibility.filter((e) => !open.includes(e));

  const pendingCount = open.filter((e) => !e.hasVoted).length;

  return (
    <>
      <PageHeader
        title="Voting"
        description="Association votes on policies, resolutions and executive elections. One ballot per member agency."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Voting" }]}
      />

      {!canCast && (
        <Alert variant="info" className="mb-6">
          Only the agency owner account can cast the agency&apos;s ballot. Staff accounts
          can see open votes and published results.
        </Alert>
      )}

      {pendingCount > 0 && canCast && (
        <Alert
          variant="warning"
          className="mb-6"
          title={`${pendingCount} ${pendingCount === 1 ? "vote awaits" : "votes await"} your ballot`}
        >
          Your agency has not yet voted in {pendingCount === 1 ? "this vote" : "these votes"}.
        </Alert>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Open votes ({open.length})
        </h2>

        {open.length === 0 ? (
          <EmptyState
            icon={VoteIcon}
            title="No votes are currently open"
            description="You will be notified when a vote opens for member agencies."
          />
        ) : (
          <ul className="space-y-3">
            {open.map((entry) => (
              <li key={entry.vote.id}>
                <Link href={`/portal/votes/${entry.vote.id}`} className="group block">
                  <Card
                    className={
                      entry.hasVoted
                        ? "transition-shadow group-hover:shadow-md"
                        : "border-amber-200 transition-shadow group-hover:shadow-md dark:border-amber-900"
                    }
                  >
                    <CardContent className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{humanizeEnum(entry.vote.type)}</Badge>
                        <StatusBadge status={entry.vote.status} />
                        {entry.vote.isAnonymous && (
                          <Badge variant="secondary">Anonymous ballot</Badge>
                        )}
                        {entry.hasVoted ? (
                          <Badge variant="success">
                            <CheckCircle2 className="size-3" aria-hidden="true" />
                            Voted
                          </Badge>
                        ) : (
                          <Badge variant="warning">Ballot outstanding</Badge>
                        )}
                      </div>

                      <h3 className="mt-2 font-semibold group-hover:text-primary">
                        {entry.vote.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {entry.vote.question}
                      </p>

                      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="size-3.5" aria-hidden="true" />
                        Closes {formatDate(entry.vote.endsAt)} (
                        {relativeTime(entry.vote.endsAt)})
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {closed.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Closed and scheduled
          </h2>

          <Card>
            <CardContent className="p-2">
              <ul className="divide-y divide-border">
                {closed.map((entry) => (
                  <li key={entry.vote.id}>
                    <Link
                      href={`/portal/votes/${entry.vote.id}`}
                      className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">
                          {entry.vote.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {humanizeEnum(entry.vote.type)} · closed{" "}
                          {formatDate(entry.vote.endsAt)}
                        </span>
                      </span>
                      <StatusBadge status={entry.vote.status} />
                      {entry.hasVoted && <Badge variant="success">Voted</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </>
  );
}
