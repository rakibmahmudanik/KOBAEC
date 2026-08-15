import Link from "next/link";
import {
  AlertOctagon,
  Download,
  Lock,
  Building2,
  Gavel,
  Paperclip,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  canViewInternalNotes,
  canViewEvidence,
  COMPLAINT_STATE_GUIDANCE,
  type ComplaintRole,
} from "@/lib/complaint-access";
import {
  formatDate,
  formatDateTime,
  formatBytes,
  humanizeEnum,
  initials,
  relativeTime,
} from "@/lib/utils";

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

/**
 * Complaint record, rendered identically for members and staff.
 *
 * What differs is what is *passed in*: internal notes are filtered out by role
 * before render, and evidence links are omitted for observers. Keeping one
 * component means the two audiences cannot drift apart in what they are shown.
 */
export function ComplaintDetail({
  complaint,
  role,
  agencyLinkBase,
}: {
  complaint: ComplaintDetailData;
  role: ComplaintRole;
  /** Set for staff so agency names link to the member record. */
  agencyLinkBase?: string;
}) {
  const showInternal = canViewInternalNotes(role);
  const showEvidence = canViewEvidence(role);

  const visibleUpdates = complaint.updates.filter(
    (update) => showInternal || !update.isInternal,
  );

  return (
    <>
      <Alert
        variant={
          complaint.status === "RESOLVED" || complaint.status === "CLOSED"
            ? "success"
            : complaint.status === "DISMISSED"
              ? "default"
              : "info"
        }
        className="mb-6"
        title={humanizeEnum(complaint.status)}
      >
        {COMPLAINT_STATE_GUIDANCE[complaint.status]}
      </Alert>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* ── The complaint ─────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertOctagon className="size-4 text-muted-foreground" aria-hidden="true" />
                The complaint
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {complaint.description}
              </p>

              {complaint.requestedResolution && (
                <div className="mt-5 rounded-lg border border-border bg-muted/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Resolution sought
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {complaint.requestedResolution}
                  </p>
                </div>
              )}

              <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-4 text-sm">
                <Meta label="Filed" value={formatDate(complaint.createdAt)} />
                {complaint.incidentDate && (
                  <Meta label="Incident date" value={formatDate(complaint.incidentDate)} />
                )}
                <Meta label="Filed by" value={complaint.filedBy.name} />
                {complaint.assignedTo && (
                  <Meta label="Handler" value={complaint.assignedTo.name} />
                )}
              </dl>
            </CardContent>
          </Card>

          {/* ── Decision ──────────────────────────────────────────────── */}
          {complaint.resolution && (
            <Card className="border-brand-200 dark:border-brand-800">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gavel className="size-4 text-muted-foreground" aria-hidden="true" />
                  Decision
                </CardTitle>
                {complaint.resolvedAt && (
                  <p className="text-sm text-muted-foreground">
                    Issued {formatDate(complaint.resolvedAt)}
                  </p>
                )}
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {complaint.resolution}
                </p>
              </CardContent>
            </Card>
          )}

          {/* ── Timeline ──────────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle>
                Case history ({visibleUpdates.length})
                {showInternal &&
                  complaint.updates.some((u) => u.isInternal) && (
                    <Badge variant="secondary" className="ml-2">
                      includes internal notes
                    </Badge>
                  )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {visibleUpdates.length === 0 ? (
                <EmptyState title="No entries yet" compact />
              ) : (
                <ul className="space-y-4">
                  {visibleUpdates.map((update) => (
                    <li key={update.id} className="flex gap-3">
                      <Avatar className="mt-0.5 size-8 shrink-0">
                        <AvatarFallback>{initials(update.author.name)}</AvatarFallback>
                      </Avatar>

                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-medium text-foreground">
                            {update.author.name}
                          </span>
                          <Badge variant="neutral">
                            {humanizeEnum(update.author.systemRole)}
                          </Badge>
                          {update.isInternal && (
                            <Badge variant="warning">
                              <Lock className="size-3" aria-hidden="true" />
                              Internal
                            </Badge>
                          )}
                          <time
                            className="text-muted-foreground"
                            dateTime={update.createdAt.toISOString()}
                            title={formatDateTime(update.createdAt)}
                          >
                            {relativeTime(update.createdAt)}
                          </time>
                        </p>

                        {update.toStatus && (
                          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                            {update.fromStatus && (
                              <>
                                <StatusBadge status={update.fromStatus} showIcon={false} />
                                <span className="text-muted-foreground">→</span>
                              </>
                            )}
                            <StatusBadge status={update.toStatus} showIcon={false} />
                          </p>
                        )}

                        <div
                          className={
                            update.isInternal
                              ? "mt-2 whitespace-pre-wrap rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30"
                              : "mt-2 whitespace-pre-wrap rounded-lg border border-border bg-card p-3 text-sm"
                          }
                        >
                          {update.note}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── Sidebar ───────────────────────────────────────────────────── */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
                Parties
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Complainant
                  </dt>
                  <dd className="mt-0.5">
                    <PartyName
                      agency={complaint.complainantAgency}
                      fallback="KOBAEC secretariat"
                      linkBase={agencyLinkBase}
                    />
                  </dd>
                </div>

                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Respondent
                  </dt>
                  <dd className="mt-0.5">
                    <PartyName
                      agency={complaint.respondentAgency}
                      fallback={complaint.respondentName ?? "Not specified"}
                      linkBase={agencyLinkBase}
                    />
                    {!complaint.respondentAgency && complaint.respondentName && (
                      <span className="mt-1 block text-xs text-amber-600 dark:text-amber-400">
                        Not a KOBAEC member — the association has no authority to sanction
                        this party.
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Category
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="outline">{humanizeEnum(complaint.category)}</Badge>
                    <StatusBadge status={complaint.severity} showIcon={false} />
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {/* ── Evidence ───────────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Paperclip className="size-4 text-muted-foreground" aria-hidden="true" />
                Evidence ({complaint.evidence.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!showEvidence ? (
                <Alert variant="default">
                  <span className="flex items-start gap-1.5">
                    <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    Evidence is restricted to the parties and the handling team.
                  </span>
                </Alert>
              ) : complaint.evidence.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No evidence has been attached.
                </p>
              ) : (
                <ul className="space-y-2">
                  {complaint.evidence.map((file) => (
                    <li key={file.id}>
                      <a
                        href={`/api/files/${file.fileKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
                      >
                        <Download
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{file.fileName}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatBytes(file.fileSize)} · {formatDate(file.createdAt)}
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              {showEvidence && complaint.evidence.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Downloads are recorded against your account in the audit log.
                </p>
              )}
            </CardContent>
          </Card>

          {/* ── Disciplinary outcome ───────────────────────────────────── */}
          {complaint.disciplinaryActions.length > 0 && (
            <Card className="border-red-200 dark:border-red-900">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gavel className="size-4 text-muted-foreground" aria-hidden="true" />
                  Disciplinary action
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {complaint.disciplinaryActions.map((action) => (
                    <li key={action.id}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={action.type} />
                        <StatusBadge status={action.status} showIcon={false} />
                      </div>
                      <p className="mt-1 text-sm font-medium">{action.violation}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{action.referenceNumber}</span> ·{" "}
                        {formatDate(action.effectiveFrom)}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                  Disciplinary records are permanent and are retained after this complaint
                  is closed.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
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
      <span className="block font-mono text-xs text-muted-foreground">
        {agency.membershipId}
      </span>
    </>
  );

  return linkBase ? (
    <Link href={`${linkBase}/${agency.id}`} className="block hover:text-primary">
      {body}
    </Link>
  ) : (
    <span className="block">{body}</span>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
