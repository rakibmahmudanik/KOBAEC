import type { ReactNode } from "react";
import { cn } from "./cn";
import { formatDate, formatDateTime } from "./format";
import { Card, Facts } from "./layout";
import { StatusBadge, tones, type Tone } from "./status-badge";

export type VerifyState = "good" | "attention" | "expired" | "suspended" | "terminated" | "not-found" | "error";

export type VerifyResultProps = {
  state: VerifyState;
  checkedAt: Date;
  agency?: {
    name: string;
    membershipId: string;
    city?: string;
    validUntil?: Date;
    goodStanding?: string;
  };
  actions?: ReactNode;
};

const copy: Record<VerifyState, { tone: Tone; label: string; message: string }> = {
  good: { tone: "success", label: "Active", message: "This agency is a KOBAEC member in good standing." },
  attention: { tone: "warning", label: "Active, not in good standing", message: "Membership is active but not currently in good standing." },
  expired: { tone: "neutral", label: "Expired", message: "This membership has expired." },
  suspended: { tone: "danger", label: "Suspended", message: "This membership is suspended." },
  terminated: { tone: "danger", label: "Terminated", message: "This membership has been terminated." },
  "not-found": { tone: "warning", label: "Not found", message: "No member has this ID. Check the characters, or contact KOBAEC." },
  error: { tone: "neutral", label: "Check unavailable", message: "We could not check right now. This is not a result." },
};

function Mark({ state }: { state: VerifyState }) {
  const path =
    state === "good"
      ? "M7 12.5l3.2 3.2L17 9"
      : state === "suspended" || state === "terminated"
        ? "M8 8l8 8M16 8l-8 8"
        : "M12 7v6M12 16.5v.5";
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-10 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10.5" />
      {/* Only a successful check is animated. */}
      <path d={path} pathLength={1} className={cn(state === "good" && "animate-kb-draw [stroke-dasharray:1]")} />
    </svg>
  );
}

export function VerifyResult({ state, agency, checkedAt, actions }: VerifyResultProps) {
  const c = copy[state];
  const message =
    state === "expired" && agency?.validUntil
      ? `This membership expired on ${formatDate(agency.validUntil)}.`
      : c.message;

  return (
    <div aria-live="polite" className="max-w-form animate-kb-enter">
      <Card className="overflow-hidden p-0 md:p-0">
        <div className={cn("flex items-center gap-4 p-5 md:p-6", tones[c.tone])}>
          <Mark state={state} />
          <div>
            <p className="text-h3 font-semibold">{c.label}</p>
            <p className="text-small">{message}</p>
          </div>
        </div>
        <div className="px-5 pb-5 md:px-6 md:pb-6">
          {agency && (
            <>
              <h2 className="py-4 text-h2 font-semibold">{agency.name}</h2>
              <Facts
                items={[
                  { label: "Membership ID", value: <span className="font-mono">{agency.membershipId}</span> },
                  ...(agency.city ? [{ label: "City", value: agency.city }] : []),
                  ...(agency.validUntil
                    ? [
                        {
                          label: state === "expired" ? "Expired on" : "Valid until",
                          value: formatDate(agency.validUntil),
                        },
                      ]
                    : []),
                  ...(agency.goodStanding
                    ? [{ label: "Good standing", value: <StatusBadge status={agency.goodStanding} /> }]
                    : []),
                ]}
              />
            </>
          )}
          <p className="border-t pt-4 text-small text-muted-foreground">Checked on {formatDateTime(checkedAt)}</p>
          {actions && <div className="mt-4 flex flex-wrap gap-3">{actions}</div>}
        </div>
      </Card>
    </div>
  );
}
