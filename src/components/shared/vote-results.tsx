import { CheckCircle2, AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type TallyResult = {
  id: string;
  label: string;
  count: number;
  percent: number;
};

/**
 * Result bars. The winner is highlighted only when quorum was met — a
 * plurality on a 20% turnout is not a mandate, and the UI should not imply it is.
 */
export function VoteResults({
  results,
  winnerId,
  quorumMet,
  totalBallots,
}: {
  results: TallyResult[];
  winnerId?: string | null;
  quorumMet: boolean;
  totalBallots: number;
}) {
  if (totalBallots === 0) {
    return (
      <p className="text-sm text-muted-foreground">No ballots have been cast yet.</p>
    );
  }

  return (
    <ul className="space-y-3">
      {results.map((result) => {
        const isWinner = quorumMet && result.id === winnerId;

        return (
          <li key={result.id}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={cn("min-w-0 flex-1", isWinner && "font-semibold")}>
                {result.label}
                {isWinner && (
                  <Badge variant="success" className="ml-2">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    Leading
                  </Badge>
                )}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {result.count} {result.count === 1 ? "vote" : "votes"} · {result.percent}%
              </span>
            </div>

            <div
              className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={result.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${result.label}: ${result.percent} percent`}
            >
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  result.label === "Abstain"
                    ? "bg-slate-400"
                    : isWinner
                      ? "bg-emerald-500"
                      : "bg-brand-500",
                )}
                style={{ width: `${result.percent}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ParticipationSummary({
  eligible,
  voted,
  participation,
  quorumPercent,
  quorumMet,
}: {
  eligible: number;
  voted: number;
  participation: number;
  quorumPercent: number;
  quorumMet: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <Figure label="Eligible voters" value={eligible} />
        <Figure label="Ballots cast" value={voted} />
        <Figure label="Participation" value={`${participation}%`} />
        {quorumPercent > 0 && (
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Quorum ({quorumPercent}%)
            </p>
            <p className="mt-0.5">
              {quorumMet ? (
                <Badge variant="success">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Met
                </Badge>
              ) : (
                <Badge variant="warning">
                  <AlertTriangle className="size-3" aria-hidden="true" />
                  Not met
                </Badge>
              )}
            </p>
          </div>
        )}
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-background"
        role="progressbar"
        aria-valuenow={participation}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Participation rate"
      >
        <div
          className={cn(
            "h-full rounded-full",
            quorumMet || quorumPercent === 0 ? "bg-emerald-500" : "bg-amber-500",
          )}
          style={{ width: `${participation}%` }}
        />
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">{value}</p>
    </div>
  );
}
