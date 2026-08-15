import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, ShieldCheck, CheckCircle2 } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { tallyVote } from "@/actions/votes";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { VoteResults, ParticipationSummary } from "@/components/shared/vote-results";
import { BallotForm } from "@/app/portal/votes/[id]/ballot-form";
import { formatDateTime, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Vote" };
export const dynamic = "force-dynamic";

export default async function PortalVotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;
  const agencyId = user.agencyId!;

  const eligibility = await prisma.voteEligibility.findUnique({
    where: { voteId_agencyId: { voteId: id, agencyId } },
    select: { hasVoted: true },
  });

  const tally = await tallyVote(id);
  if (!tally) notFound();

  // An agency not on the electorate has no business reading the ballot paper.
  if (!eligibility) {
    return (
      <div className="mx-auto max-w-2xl">
        <Alert variant="info" title="Your agency is not on this electorate">
          Eligibility is frozen when a vote is created. Agencies admitted afterwards do not
          receive a ballot for it.
        </Alert>
      </div>
    );
  }

  const { vote } = tally;
  const now = new Date();
  const isOpen = vote.status === "OPEN" && now >= vote.startsAt && now <= vote.endsAt;
  const canCast = user.permissions.has("votes.cast");

  // Result visibility is a property of the vote, not of who is asking.
  const showResults =
    vote.resultVisibility === "ALWAYS" ||
    (vote.resultVisibility === "AFTER_CLOSE" && vote.status === "CLOSED");

  const options = await prisma.voteOption.findMany({
    where: { voteId: id },
    orderBy: { displayOrder: "asc" },
    select: { id: true, label: true, description: true },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/portal/votes"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All votes
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(vote.type)}</Badge>
        <StatusBadge status={vote.status} />
        {vote.isAnonymous && <Badge variant="secondary">Anonymous ballot</Badge>}
      </div>

      <PageHeader
        title={vote.title}
        description={
          isOpen
            ? `Voting closes ${formatDateTime(vote.endsAt)} (${relativeTime(vote.endsAt)})`
            : `Voting closed ${formatDateTime(vote.endsAt)}`
        }
      />

      <Card className="mb-6">
        <CardContent className="p-6">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            The question
          </p>
          <p className="mt-1.5 text-lg font-medium leading-snug">{vote.question}</p>

          {vote.description && (
            <div className="mt-5 border-t border-border pt-4">
              <PolicyContent content={vote.description} />
            </div>
          )}

          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                Opens
              </dt>
              <dd className="mt-0.5">{formatDateTime(vote.startsAt)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                Closes
              </dt>
              <dd className="mt-0.5">{formatDateTime(vote.endsAt)}</dd>
            </div>
            {vote.quorumPercent > 0 && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Quorum required
                </dt>
                <dd className="mt-0.5">{vote.quorumPercent}% participation</dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      {vote.isAnonymous && (
        <Alert variant="info" className="mb-6" title="This ballot is anonymous">
          <span className="flex items-start gap-1.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Your choice is stored without any link to your agency or account. Turnout is
            tracked separately, so the record shows that your agency voted but not how.
          </span>
        </Alert>
      )}

      {/* ── Ballot ──────────────────────────────────────────────────────── */}
      {eligibility.hasVoted ? (
        <Alert variant="success" className="mb-6" title="Your agency has voted">
          <span className="flex items-start gap-1.5">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            One ballot per member agency. It cannot be changed once cast.
          </span>
        </Alert>
      ) : isOpen && canCast ? (
        <Card className="mb-6 border-brand-200 dark:border-brand-800">
          <CardHeader>
            <CardTitle>Cast your agency&apos;s ballot</CardTitle>
            <p className="text-sm text-muted-foreground">
              This is final — a ballot cannot be changed after submission.
            </p>
          </CardHeader>
          <CardContent>
            <BallotForm voteId={vote.id} options={options} />
          </CardContent>
        </Card>
      ) : isOpen && !canCast ? (
        <Alert variant="info" className="mb-6">
          Only the agency owner account can cast the ballot.
        </Alert>
      ) : (
        <Alert variant="info" className="mb-6" title="Voting is closed">
          <span className="flex items-start gap-1.5">
            <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            This vote closed on {formatDateTime(vote.endsAt)}.
          </span>
        </Alert>
      )}

      {/* ── Results ─────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Results</CardTitle>
        </CardHeader>
        <CardContent>
          {showResults ? (
            <>
              <ParticipationSummary
                eligible={tally.eligible}
                voted={tally.voted}
                participation={tally.participation}
                quorumPercent={vote.quorumPercent}
                quorumMet={tally.quorumMet}
              />

              {vote.quorumPercent > 0 && !tally.quorumMet && vote.status === "CLOSED" && (
                <Alert variant="warning" className="mt-4" title="Quorum was not met">
                  Participation of {tally.participation}% fell short of the {vote.quorumPercent}%
                  required, so this result is not binding.
                </Alert>
              )}

              <div className="mt-5">
                <VoteResults
                  results={tally.results}
                  winnerId={tally.winner?.id}
                  quorumMet={tally.quorumMet}
                  totalBallots={tally.totalBallots}
                />
              </div>
            </>
          ) : (
            <>
              <ParticipationSummary
                eligible={tally.eligible}
                voted={tally.voted}
                participation={tally.participation}
                quorumPercent={vote.quorumPercent}
                quorumMet={tally.quorumMet}
              />
              <p className="mt-4 text-sm text-muted-foreground">
                {vote.resultVisibility === "AFTER_CLOSE"
                  ? "Detailed results are published when voting closes. Participation is shown live so members can see whether quorum is on track."
                  : "Results for this vote are restricted to KOBAEC administrators."}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
