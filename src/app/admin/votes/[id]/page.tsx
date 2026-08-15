import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, Users, CheckCircle2, Clock } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { tallyVote } from "@/actions/votes";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { VoteResults, ParticipationSummary } from "@/components/shared/vote-results";
import { VoteStatusActions } from "@/app/admin/votes/[id]/status-actions";
import { formatDateTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Vote" };
export const dynamic = "force-dynamic";

export default async function AdminVotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("votes.view");
  const { id } = await params;

  const tally = await tallyVote(id);
  if (!tally) notFound();

  const { vote } = tally;

  const eligibility = await prisma.voteEligibility.findMany({
    where: { voteId: id },
    orderBy: { agency: { name: "asc" } },
    select: {
      hasVoted: true,
      agency: { select: { id: true, name: true, membershipId: true } },
    },
  });

  // Named ballots can be listed; anonymous ones deliberately cannot.
  const namedResponses = vote.isAnonymous
    ? []
    : await prisma.voteResponse.findMany({
        where: { voteId: id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          createdAt: true,
          option: { select: { label: true } },
          agency: { select: { id: true, name: true, membershipId: true } },
        },
      });

  const voted = eligibility.filter((e) => e.hasVoted);
  const notVoted = eligibility.filter((e) => !e.hasVoted);

  return (
    <>
      <Link
        href="/admin/votes"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All votes
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(vote.type)}</Badge>
        <StatusBadge status={vote.status} />
        {vote.isAnonymous && <Badge variant="secondary">Anonymous ballot</Badge>}
        <Badge variant="neutral">{humanizeEnum(vote.resultVisibility)}</Badge>
      </div>

      <PageHeader
        title={vote.title}
        description={`${formatDateTime(vote.startsAt)} — ${formatDateTime(vote.endsAt)}`}
        actions={
          user.permissions.has("votes.manage") ? (
            <VoteStatusActions
              voteId={vote.id}
              title={vote.title}
              status={vote.status}
            />
          ) : undefined
        }
      />

      <Card className="mb-6">
        <CardContent className="p-6">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            The question
          </p>
          <p className="mt-1.5 text-lg font-medium">{vote.question}</p>

          <div className="mt-5">
            <ParticipationSummary
              eligible={tally.eligible}
              voted={tally.voted}
              participation={tally.participation}
              quorumPercent={vote.quorumPercent}
              quorumMet={tally.quorumMet}
            />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="results">
        <TabsList>
          <TabsTrigger value="results">Results</TabsTrigger>
          <TabsTrigger value="turnout">
            Turnout ({voted.length}/{eligibility.length})
          </TabsTrigger>
          {!vote.isAnonymous && (
            <TabsTrigger value="ballots">Ballots ({namedResponses.length})</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="results">
          <Card>
            <CardHeader>
              <CardTitle>Tally</CardTitle>
            </CardHeader>
            <CardContent>
              {vote.quorumPercent > 0 && !tally.quorumMet && (
                <Alert variant="warning" className="mb-5" title="Quorum not met">
                  Participation of {tally.participation}% is below the required{" "}
                  {vote.quorumPercent}%. The result is not binding unless quorum is
                  reached before closing.
                </Alert>
              )}

              <VoteResults
                results={tally.results}
                winnerId={tally.winner?.id}
                quorumMet={tally.quorumMet}
                totalBallots={tally.totalBallots}
              />

              {tally.winner && tally.quorumMet && vote.status === "CLOSED" && (
                <Alert variant="success" className="mt-5" title="Outcome">
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <strong>{tally.winner.label}</strong> carried with {tally.winner.count}{" "}
                    of {tally.totalBallots} ballots ({tally.winner.percent}%), on{" "}
                    {tally.participation}% participation.
                  </span>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="turnout">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2
                    className="size-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  Voted ({voted.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <AgencyList entries={voted} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock
                    className="size-4 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  Not yet voted ({notVoted.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <AgencyList entries={notVoted} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {!vote.isAnonymous && (
          <TabsContent value="ballots">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="size-4 text-muted-foreground" aria-hidden="true" />
                  Individual ballots
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Alert variant="info" className="mb-4">
                  This vote was configured as a named ballot, so how each agency voted is
                  on record. Anonymous votes store no such link.
                </Alert>

                <ul className="divide-y divide-border">
                  {namedResponses.map((response) => (
                    <li
                      key={response.id}
                      className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <span className="min-w-0 flex-1">
                        {response.agency ? (
                          <Link
                            href={`/admin/members/${response.agency.id}`}
                            className="text-sm font-medium hover:text-primary hover:underline"
                          >
                            {response.agency.name}
                          </Link>
                        ) : (
                          <span className="text-sm font-medium">Unknown agency</span>
                        )}
                        <span className="block font-mono text-xs text-muted-foreground">
                          {response.agency?.membershipId}
                        </span>
                      </span>
                      <Badge variant="outline">{response.option.label}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(response.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {vote.description && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Background</CardTitle>
          </CardHeader>
          <CardContent>
            <PolicyContent content={vote.description} />
          </CardContent>
        </Card>
      )}

      {vote.isAnonymous && (
        <Alert variant="info" className="mt-6" title="Anonymous ballot">
          <span className="flex items-start gap-1.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            No record links a ballot to an agency — not for administrators either. Turnout
            is tracked separately so participation and quorum remain verifiable.
          </span>
        </Alert>
      )}
    </>
  );
}

function AgencyList({
  entries,
}: {
  entries: { agency: { id: string; name: string; membershipId: string | null } }[];
}) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">None.</p>;
  }

  return (
    <ul className="max-h-96 divide-y divide-border overflow-y-auto">
      {entries.map((entry) => (
        <li key={entry.agency.id} className="py-2 first:pt-0 last:pb-0">
          <Link
            href={`/admin/members/${entry.agency.id}`}
            className="block hover:opacity-80"
          >
            <p className="text-sm font-medium">{entry.agency.name}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {entry.agency.membershipId}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
