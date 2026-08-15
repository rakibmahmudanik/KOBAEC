import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Gavel, Scale, Download, Building2, FileText } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { AppealDecisionPanel } from "@/app/admin/disciplinary/[id]/appeal-panel";
import {
  formatDate,
  formatDateTime,
  formatBytes,
  daysUntil,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Disciplinary action" };
export const dynamic = "force-dynamic";

export default async function DisciplinaryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("disciplinary.view");
  const { id } = await params;

  const action = await prisma.disciplinaryAction.findUnique({
    where: { id },
    include: {
      agency: {
        select: { id: true, name: true, membershipId: true, status: true, city: true },
      },
      issuedBy: { select: { name: true } },
      complaint: { select: { id: true, referenceNumber: true, subject: true } },
      evidence: {
        where: { deletedAt: null },
        select: { id: true, fileKey: true, fileName: true, fileSize: true },
      },
      appeals: {
        orderBy: { createdAt: "desc" },
        include: {
          submittedBy: { select: { name: true } },
          decidedBy: { select: { name: true } },
          documents: {
            where: { deletedAt: null },
            select: { id: true, fileKey: true, fileName: true, fileSize: true },
          },
        },
      },
    },
  });

  if (!action) notFound();

  const relatedPolicy = action.relatedPolicyId
    ? await prisma.policy.findUnique({
        where: { id: action.relatedPolicyId },
        select: { slug: true, title: true },
      })
    : null;

  const appealDays = action.appealDeadline ? daysUntil(action.appealDeadline) : null;
  const activeAppeal = action.appeals.find(
    (a) => !["REJECTED", "CLOSED", "APPROVED"].includes(a.status),
  );

  return (
    <>
      <Link
        href="/admin/disciplinary"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All disciplinary actions
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={action.type} />
        <StatusBadge status={action.status} showIcon={false} />
        <span className="font-mono text-xs text-muted-foreground">
          {action.referenceNumber}
        </span>
      </div>

      <PageHeader
        title={action.violation}
        description={`Issued to ${action.agency.name} by ${action.issuedBy.name} on ${formatDate(action.effectiveFrom)}`}
        actions={
          <Button asChild variant="outline">
            <Link href={`/admin/members/${action.agency.id}`}>
              <Building2 className="size-4" />
              Member record
            </Link>
          </Button>
        }
      />

      {action.status === "OVERTURNED" && (
        <Alert variant="success" className="mb-6" title="Overturned on appeal">
          This sanction was set aside by the executive committee. The record is retained —
          that it was issued and then overturned is part of the member&apos;s history.
        </Alert>
      )}

      {action.status === "ACTIVE" && appealDays !== null && (
        <Alert
          variant={appealDays >= 0 ? "info" : "default"}
          className="mb-6"
          title={
            appealDays >= 0
              ? `Appeal window open — ${appealDays} days remaining`
              : "Appeal window closed"
          }
        >
          {appealDays >= 0
            ? `The agency may lodge an appeal until ${formatDate(action.appealDeadline!)}.`
            : `The deadline passed on ${formatDate(action.appealDeadline!)}. No appeal was lodged in time.`}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gavel className="size-4 text-muted-foreground" aria-hidden="true" />
                Findings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {action.description}
              </p>

              <div className="mt-5 rounded-lg border border-border bg-muted/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Decision
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{action.decision}</p>
              </div>
            </CardContent>
          </Card>

          {/* ── Appeals ───────────────────────────────────────────────── */}
          {action.appeals.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scale className="size-4 text-muted-foreground" aria-hidden="true" />
                  Appeals ({action.appeals.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-5">
                  {action.appeals.map((appeal) => (
                    <li key={appeal.id} className="rounded-lg border border-border p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={appeal.status} showIcon={false} />
                        <span className="font-mono text-xs text-muted-foreground">
                          {appeal.referenceNumber}
                        </span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          Lodged {formatDate(appeal.createdAt)} by {appeal.submittedBy.name}
                        </span>
                      </div>

                      <div className="mt-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Grounds
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm">{appeal.grounds}</p>
                      </div>

                      {appeal.hearingScheduledAt && (
                        <p className="mt-3 text-sm">
                          <span className="text-muted-foreground">Hearing: </span>
                          {formatDateTime(appeal.hearingScheduledAt)}
                        </p>
                      )}

                      {appeal.documents.length > 0 && (
                        <ul className="mt-3 space-y-1.5">
                          {appeal.documents.map((file) => (
                            <li key={file.id}>
                              <a
                                href={`/api/files/${file.fileKey}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent"
                              >
                                <Download className="size-3.5" aria-hidden="true" />
                                {file.fileName}
                                <span className="text-muted-foreground">
                                  {formatBytes(file.fileSize)}
                                </span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}

                      {appeal.decision && (
                        <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Committee decision
                            {appeal.decidedBy && ` — ${appeal.decidedBy.name}`}
                            {appeal.decidedAt && `, ${formatDate(appeal.decidedAt)}`}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm">
                            {appeal.decision}
                          </p>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* ── Decide the open appeal ────────────────────────────────── */}
          {activeAppeal && user.permissions.has("appeals.decide") && (
            <AppealDecisionPanel
              appealId={activeAppeal.id}
              reference={activeAppeal.referenceNumber}
              currentStatus={activeAppeal.status}
              sanctionType={action.type}
              agencyName={action.agency.name}
            />
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4 text-sm">
                <Row label="Agency">
                  <Link
                    href={`/admin/members/${action.agency.id}`}
                    className="font-medium hover:text-primary"
                  >
                    {action.agency.name}
                  </Link>
                  <span className="block font-mono text-xs text-muted-foreground">
                    {action.agency.membershipId}
                  </span>
                </Row>
                <Row label="Current agency status">
                  <StatusBadge status={action.agency.status} />
                </Row>
                <Row label="Sanction">
                  <StatusBadge status={action.type} />
                </Row>
                <Row label="Effective from">{formatDate(action.effectiveFrom)}</Row>
                {action.effectiveUntil && (
                  <Row label="Effective until">{formatDate(action.effectiveUntil)}</Row>
                )}
                {action.appealDeadline && (
                  <Row label="Appeal deadline">{formatDate(action.appealDeadline)}</Row>
                )}
                {relatedPolicy && (
                  <Row label="Policy breached">
                    <Link
                      href={`/admin/policies/${relatedPolicy.slug}`}
                      className="hover:text-primary hover:underline"
                    >
                      {relatedPolicy.title}
                    </Link>
                  </Row>
                )}
                {action.complaint && (
                  <Row label="Arising from">
                    <Link
                      href={`/admin/complaints/${action.complaint.id}`}
                      className="font-mono text-xs hover:text-primary hover:underline"
                    >
                      {action.complaint.referenceNumber}
                    </Link>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {action.complaint.subject}
                    </span>
                  </Row>
                )}
                <Row label="Issued by">{action.issuedBy.name}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
                Evidence ({action.evidence.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {action.evidence.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No evidence attached to this action.
                </p>
              ) : (
                <ul className="space-y-2">
                  {action.evidence.map((file) => (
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
                        <span className="min-w-0 flex-1 truncate">{file.fileName}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatBytes(file.fileSize)}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
