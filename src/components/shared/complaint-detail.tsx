import Link from "next/link";
import {
  AlertOctagon,
  Building2,
  Download,
  Gavel,
  Lock,
  Paperclip,
} from "lucide-react";

import {
  Card,
  EmptyState,
  Facts,
  Notice,
  StatusBadge,
  Timeline,
  formatDate,
  formatDateTime,
} from "@/components/kit";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import {
  COMPLAINT_STATE_GUIDANCE,
  canViewEvidence,
  canViewInternalNotes,
  type ComplaintRole,
} from "@/lib/complaint-access";
import { formatBytes, humanizeEnum, initials, relativeTime } from "@/lib/utils";

type ComplaintUpdate = {
  id: string;
  note: string;
  isInternal: boolean;
  fromStatus: string | null;
  toStatus: string | null;
  createdAt: Date;
  author: { id: string; name: string; systemRole: string };
};

export type ComplaintDetailData = {
  id: string;
  referenceNumber: string;
  subject: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  incidentDate: Date | null;
  requestedResolution: string | null;
  resolution: string | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  respondentName: string | null;
  complainantAgency: { id: string; name: string; membershipId: string | null } | null;
  respondentAgency: { id: string; name: string; membershipId: string | null } | null;
  filedBy: { name: string };
  assignedTo: { id: string; name: string } | null;
  evidence: {
    id: string;
    fileKey: string;
    fileName: string;
    fileSize: number;
    createdAt: Date;
  }[];
  updates: ComplaintUpdate[];
  disciplinaryActions: {
    id: string;
    referenceNumber: string;
    type: string;
    status: string;
    violation: string;
    effectiveFrom: Date;
  }[];
};

const WORKFLOW_STATES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "EVIDENCE_REQUESTED",
  "INVESTIGATION",
  "HEARING",
  "DECISION_PENDING",
  "RESOLVED",
  "DISMISSED",
  "CLOSED",
] as const;

function buildWorkflowTimeline(
  currentStatus: string,
  createdAt: Date,
  updates: ComplaintUpdate[],
) {
  const stageIndex = new Map<string, number>(
    WORKFLOW_STATES.map((s, i) => [s, i]),
  );
  const currentIdx = stageIndex.get(currentStatus) ?? 0;

  // Track timestamps observed on status transitions.
  const reachedAt = new Map<string, Date>([["SUBMITTED", createdAt]]);
  for (const update of updates) {
    if (update.toStatus && !reachedAt.has(update.toStatus)) {
      reachedAt.set(update.toStatus, update.createdAt);
    }
  }

  return WORKFLOW_STATES.map((stage, idx) => {
    // Keep mutually exclusive RESOLVED / DISMISSED clear on the 9-state path.
    const isResolvedWhileDismissed =
      stage === "RESOLVED" && currentStatus === "DISMISSED";
    const isDismissedWhileResolved =
      stage === "DISMISSED" &&
      (currentStatus === "RESOLVED" ||
        (currentStatus === "CLOSED" && reachedAt.has("RESOLVED")));

    let state: "done" | "current" | "upcoming" = "upcoming";
    if (stage === currentStatus) {
      state = "current";
    } else if (
      !isResolvedWhileDismissed &&
      !isDismissedWhileResolved &&
      (reachedAt.has(stage) || idx < currentIdx)
    ) {
      state = "done";
    }

    const timestamp = reachedAt.get(stage);
    return {
      title: humanizeEnum(stage),
      date: timestamp ? formatDateTime(timestamp) : undefined,
      note:
        stage === currentStatus
          ? COMPLAINT_STATE_GUIDANCE[stage]
          : undefined,
      state,
    };
  });
}

/**
 * Complaint record shared across portal parties, handlers, and observers.
 * OBSERVER role never receives evidence or internal notes sections.
 */
export function ComplaintDetail({
  complaint,
  role,
  agencyLinkBase,
}: {
  complaint: ComplaintDetailData;
  role: ComplaintRole;
  agencyLinkBase?: string;
}) {
  const showInternal = canViewInternalNotes(role);
  const showEvidence = canViewEvidence(role);

  const visibleUpdates = complaint.updates.filter(
    (update) => showInternal || !update.isInternal,
  );

  const workflowItems = buildWorkflowTimeline(
    complaint.status,
    complaint.createdAt,
    visibleUpdates,
  );

  return (
    <div className="space-y-6">
      <Notice tone="info" title="Confidential complaint record">
        Complaint details, party submissions, and uploaded evidence are restricted to
        the involved parties and the KOBAEC handling team.
      </Notice>

      <Notice
        tone={
          complaint.status === "RESOLVED" || complaint.status === "CLOSED"
            ? "success"
            : "info"
        }
        title={humanizeEnum(complaint.status)}
      >
        {COMPLAINT_STATE_GUIDANCE[complaint.status]}
      </Notice>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-h3 text-ink">
              <AlertOctagon className="size-4 text-ink-muted" aria-hidden="true" />
              The complaint
            </h2>

            <p className="whitespace-pre-wrap text-small leading-relaxed text-ink">
              {complaint.description}
            </p>

            {complaint.requestedResolution && (
              <div className="rounded-md border border-border bg-surface-muted p-4">
                <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
                  Resolution sought
                </p>
                <p className="mt-1 whitespace-pre-wrap text-small text-ink">
                  {complaint.requestedResolution}
                </p>
              </div>
            )}

            <div className="border-t border-border pt-4">
              <Facts
                items={[
                  { label: "Filed", value: formatDate(complaint.createdAt) },
                  ...(complaint.incidentDate
                    ? [{ label: "Incident date", value: formatDate(complaint.incidentDate) }]
                    : []),
                  { label: "Filed by", value: complaint.filedBy.name },
                  ...(complaint.assignedTo
                    ? [{ label: "Handler", value: complaint.assignedTo.name }]
                    : []),
                ]}
              />
            </div>
          </Card>

          {complaint.resolution && (
            <Card className="space-y-3 border-brand-200 dark:border-brand-800">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-h3 text-ink">
                  <Gavel className="size-4 text-ink-muted" aria-hidden="true" />
                  Written decision
                </h2>
                {complaint.resolvedAt && (
                  <span className="text-caption text-ink-muted">
                    Issued {formatDate(complaint.resolvedAt)}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-small leading-relaxed text-ink">
                {complaint.resolution}
              </p>
            </Card>
          )}

          {/* Vertical 9-state workflow timeline */}
          <Card className="space-y-4">
            <h2 className="text-h3 text-ink">Workflow progress (9 stages)</h2>
            <Timeline items={workflowItems} />
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-h3 text-ink">
                Case updates ({visibleUpdates.length})
              </h2>
              {showInternal && complaint.updates.some((u) => u.isInternal) && (
                <Badge variant="secondary">includes internal notes</Badge>
              )}
            </div>

            {visibleUpdates.length === 0 ? (
              <EmptyState title="No case updates recorded yet" />
            ) : (
              <ul className="space-y-4">
                {visibleUpdates.map((update) => (
                  <li key={update.id} className="flex gap-3">
                    <Avatar className="mt-0.5 size-8 shrink-0">
                      <AvatarFallback>{initials(update.author.name)}</AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-caption">
                        <span className="font-medium text-ink">
                          {update.author.name}
                        </span>
                        <Badge variant="neutral">
                          {humanizeEnum(update.author.systemRole)}
                        </Badge>
                        {showInternal && update.isInternal && (
                          <Badge variant="warning">
                            <Lock className="size-3" aria-hidden="true" />
                            Internal
                          </Badge>
                        )}
                        <time
                          className="text-ink-muted"
                          dateTime={update.createdAt.toISOString()}
                          title={formatDateTime(update.createdAt)}
                        >
                          {relativeTime(update.createdAt)}
                        </time>
                      </p>

                      {update.toStatus && (
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-caption">
                          {update.fromStatus && (
                            <>
                              <StatusBadge status={update.fromStatus} />
                              <span className="text-ink-muted">→</span>
                            </>
                          )}
                          <StatusBadge status={update.toStatus} />
                        </p>
                      )}

                      <div
                        className={
                          update.isInternal
                            ? "mt-2 whitespace-pre-wrap rounded-md border border-warning bg-warning-soft p-3 text-small text-warning-ink"
                            : "mt-2 whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-small text-ink"
                        }
                      >
                        {update.note}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-h3 text-ink">
              <Building2 className="size-4 text-ink-muted" aria-hidden="true" />
              Parties
            </h2>

            <dl className="space-y-4 text-small">
              <div>
                <dt className="text-caption uppercase tracking-wide text-ink-muted">
                  Complainant
                </dt>
                <dd className="mt-0.5 text-ink">
                  <PartyName
                    agency={complaint.complainantAgency}
                    fallback="KOBAEC secretariat"
                    linkBase={agencyLinkBase}
                  />
                </dd>
              </div>

              <div>
                <dt className="text-caption uppercase tracking-wide text-ink-muted">
                  Respondent
                </dt>
                <dd className="mt-0.5 text-ink">
                  <PartyName
                    agency={complaint.respondentAgency}
                    fallback={complaint.respondentName ?? "Not specified"}
                    linkBase={agencyLinkBase}
                  />
                  {!complaint.respondentAgency && complaint.respondentName && (
                    <span className="mt-1 block text-caption text-warning-ink">
                      Not a KOBAEC member — the association has no authority to sanction
                      this party.
                    </span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-caption uppercase tracking-wide text-ink-muted">
                  Category & severity
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  <Badge variant="outline">{humanizeEnum(complaint.category)}</Badge>
                  <StatusBadge status={complaint.severity} />
                </dd>
              </div>
            </dl>
          </Card>

          {/* Evidence card is hidden entirely from OBSERVER accounts. */}
          {showEvidence && (
            <Card className="space-y-4">
              <h2 className="flex items-center gap-2 text-h3 text-ink">
                <Paperclip className="size-4 text-ink-muted" aria-hidden="true" />
                Evidence ({complaint.evidence.length})
              </h2>

              {complaint.evidence.length === 0 ? (
                <p className="text-small text-ink-muted">
                  No evidence has been attached.
                </p>
              ) : (
                <>
                  <ul className="space-y-2">
                    {complaint.evidence.map((file) => (
                      <li key={file.id}>
                        <a
                          href={`/api/files/${file.fileKey}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2.5 rounded-md border border-border px-3 py-2 text-small hover:bg-surface-muted"
                        >
                          <Download
                            className="size-4 shrink-0 text-ink-muted"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-ink">
                              {file.fileName}
                            </span>
                            <span className="text-caption text-ink-muted">
                              {formatBytes(file.fileSize)} · {formatDate(file.createdAt)}
                            </span>
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <p className="text-caption text-ink-muted">
                    Downloads are recorded against your account in the audit log.
                  </p>
                </>
              )}
            </Card>
          )}

          {complaint.disciplinaryActions.length > 0 && (
            <Card className="space-y-3 border-danger">
              <h2 className="flex items-center gap-2 text-h3 text-ink">
                <Gavel className="size-4 text-ink-muted" aria-hidden="true" />
                Disciplinary action
              </h2>

              <ul className="space-y-3">
                {complaint.disciplinaryActions.map((action) => (
                  <li key={action.id}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={action.type} />
                      <StatusBadge status={action.status} />
                    </div>
                    <p className="mt-1 text-small font-medium text-ink">
                      {action.violation}
                    </p>
                    <p className="text-caption text-ink-muted">
                      <span className="font-mono">{action.referenceNumber}</span> ·{" "}
                      {formatDate(action.effectiveFrom)}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="border-t border-border pt-3 text-caption text-ink-muted">
                Disciplinary records are permanent and retained after closure.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function PartyName({
  agency,
  fallback,
  linkBase,
}: {
  agency: { id: string; name: string; membershipId: string | null } | null;
  fallback: string;
  linkBase?: string;
}) {
  if (!agency) return <span className="font-medium">{fallback}</span>;

  const body = (
    <>
      <span className="block font-medium">{agency.name}</span>
      <span className="block font-mono text-caption text-ink-muted">
        {agency.membershipId}
      </span>
    </>
  );

  return linkBase ? (
    <Link
      href={`${linkBase}/${agency.id}`}
      className="block hover:text-brand-700 dark:hover:text-brand-300"
    >
      {body}
    </Link>
  ) : (
    <span className="block">{body}</span>
  );
}
