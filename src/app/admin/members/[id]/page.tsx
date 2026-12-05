import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Building2,
  FileText,
  Download,
  ShieldCheck,
  Users,
  ExternalLink,
  Gavel,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { evaluateStanding, STANDING_CHECKS } from "@/lib/good-standing";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ActivityTimeline, type TimelineItem } from "@/components/shared/activity-timeline";
import { StaffManager } from "@/components/shared/staff-manager";
import { MemberStatusActions } from "@/app/admin/members/[id]/status-actions";
import { AgencyEditForm } from "@/app/admin/members/[id]/agency-edit-form";
import { DocumentReview } from "@/app/admin/members/[id]/document-review";
import {
  formatDate,
  formatBytes,
  formatCurrency,
  humanizeEnum,
  maskIdentifier,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Member agency" };
export const dynamic = "force-dynamic";

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("members.view");
  const { id } = await params;

  const agency = await prisma.agency.findFirst({
    where: { id, deletedAt: null },
    include: {
      owner: { select: { id: true, name: true, email: true, lastLoginAt: true, status: true } },
      staff: {
        where: { deletedAt: null },
        orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              status: true,
              lastLoginAt: true,
            },
          },
        },
      },
      memberships: { where: { deletedAt: null }, orderBy: { expiryDate: "desc" } },
      documents: { where: { deletedAt: null }, orderBy: { type: "asc" } },
      payments: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      policyAcceptances: {
        orderBy: { acceptedAt: "desc" },
        include: {
          policyVersion: { include: { policy: { select: { title: true } } } },
          user: { select: { name: true } },
        },
      },
      disciplinaryActions: { orderBy: { createdAt: "desc" } },
      _count: {
        select: { complaintsAgainst: true, complaintsFiled: true, studentRegistrations: true },
      },
    },
  });

  if (!agency) notFound();

  const [standing, auditTrail] = await Promise.all([
    evaluateStanding(agency.id),
    prisma.auditLog.findMany({
      where: { entityType: "Agency", entityId: agency.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        action: true,
        description: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
  ]);

  const current = agency.memberships[0];
  const canEdit = user.permissions.has("members.edit");

  const timeline: TimelineItem[] = auditTrail.map((log) => ({
    id: log.id,
    title: log.description,
    actor: log.user?.name ?? "System",
    timestamp: log.createdAt,
    tone:
      log.action === "SUSPEND" || log.action === "TERMINATE"
        ? "danger"
        : log.action === "APPROVE" || log.action === "REINSTATE"
          ? "success"
          : "default",
  }));

  return (
    <>
      <PageHeader
        title={agency.name}
        description={`${agency.membershipId ?? "No membership ID"} · ${agency.city} · member since ${formatDate(agency.memberSince, { month: "long", year: "numeric" })}`}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Members", href: "/admin/members" },
          { label: agency.name },
        ]}
        actions={
          <>
            {user.permissions.has("disciplinary.issue") &&
              agency.status !== "TERMINATED" && (
                <Button asChild variant="outline">
                  <Link href={`/admin/disciplinary/new?agencyId=${agency.id}`}>
                    <Gavel className="size-4" />
                    Issue sanction
                  </Link>
                </Button>
              )}
            {agency.isPubliclyListed && (
              <Button asChild variant="outline">
                <Link href={`/members/${agency.slug}`} target="_blank">
                  <ExternalLink className="size-4" />
                  Public profile
                </Link>
              </Button>
            )}
            <MemberStatusActions
              agencyId={agency.id}
              agencyName={agency.name}
              currentStatus={agency.status}
              canSuspend={user.permissions.has("members.suspend")}
              canTerminate={user.permissions.has("members.terminate")}
              canReinstate={user.permissions.has("members.reinstate")}
            />
          </>
        }
      />

      {/* Status strip */}
      <Card className="mb-6">
        <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <Cell label="Membership status">
            <StatusBadge status={agency.status} />
          </Cell>
          <Cell label="Good standing">
            <StatusBadge status={agency.standingStatus} />
            {agency.standingOverride && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                Manually overridden
              </p>
            )}
          </Cell>
          <Cell label="Membership expires">
            <span className="text-sm font-medium">
              {current ? formatDate(current.expiryDate) : "—"}
            </span>
          </Cell>
          <Cell label="Fee status">
            <BooleanBadge
              value={Boolean(current?.feePaid)}
              trueLabel="Paid"
              falseLabel="Outstanding"
            />
          </Cell>
        </div>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="compliance">Compliance</TabsTrigger>
          <TabsTrigger value="documents">Documents ({agency.documents.length})</TabsTrigger>
          <TabsTrigger value="staff">Staff ({agency.staff.length})</TabsTrigger>
          <TabsTrigger value="membership">Membership</TabsTrigger>
          <TabsTrigger value="policies">Policies</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          {canEdit && <TabsTrigger value="edit">Edit</TabsTrigger>}
        </TabsList>

        {/* ── Overview ─────────────────────────────────────────────────── */}
        <TabsContent value="overview">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
                  Company details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Detail label="Trading name" value={agency.name} />
                  <Detail label="Legal name" value={agency.legalName} />
                  <Detail label="Established" value={agency.yearEstablished?.toString()} />
                  <Detail label="Trade licence" value={agency.tradeLicenseNo} mono />
                  <Detail label="TIN" value={agency.tinNumber} mono />
                  <Detail label="Company reg." value={agency.companyRegNo} mono />
                  <Detail label="City" value={agency.city} />
                  <Detail label="District" value={agency.district} />
                  <Detail
                    label="Office address"
                    value={agency.officeAddress}
                    className="sm:col-span-2"
                  />
                  <Detail label="Phone" value={agency.phone} />
                  <Detail label="Email" value={agency.email} />
                  <Detail label="Website" value={agency.website} />
                  <Detail label="Publicly listed" value={agency.isPubliclyListed ? "Yes" : "No"} />
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="size-4 text-muted-foreground" aria-hidden="true" />
                  Owner
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Detail label="Name" value={agency.ownerName} />
                  <Detail label="Email" value={agency.ownerEmail} />
                  <Detail label="Phone" value={agency.ownerPhone} />
                  <Detail label="NID" value={maskIdentifier(agency.ownerNid)} mono />
                  <Detail label="Passport" value={maskIdentifier(agency.ownerPassport)} mono />
                  <Detail
                    label="Portal account"
                    value={agency.owner ? humanizeEnum(agency.owner.status) : "Not linked"}
                  />
                  <Detail
                    label="Last sign-in"
                    value={
                      agency.owner?.lastLoginAt
                        ? formatDate(agency.owner.lastLoginAt)
                        : "Never"
                    }
                  />
                </dl>

                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 text-center">
                  <Metric label="Complaints against" value={agency._count.complaintsAgainst} />
                  <Metric label="Complaints filed" value={agency._count.complaintsFiled} />
                  <Metric label="Disciplinary" value={agency.disciplinaryActions.length} />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Compliance ───────────────────────────────────────────────── */}
        <TabsContent value="compliance">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />
                Good-standing evaluation
              </CardTitle>
            </CardHeader>
            <CardContent>
              {agency.standingOverride && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/40">
                  <p className="font-medium">Status manually overridden</p>
                  <p className="mt-1 text-muted-foreground">
                    {agency.standingOverrideReason}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    The engine would otherwise report{" "}
                    <strong>{humanizeEnum(standing.standing)}</strong>.
                  </p>
                </div>
              )}

              <ul className="space-y-3">
                {(Object.keys(standing.detail) as (keyof typeof STANDING_CHECKS)[]).map(
                  (key) => (
                    <li
                      key={key}
                      className="flex flex-wrap items-start gap-3 rounded-lg border border-border p-3"
                    >
                      <BooleanBadge
                        value={standing.detail[key].passed}
                        trueLabel="Pass"
                        falseLabel="Fail"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{STANDING_CHECKS[key]}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {standing.detail[key].note}
                        </p>
                      </div>
                    </li>
                  ),
                )}
              </ul>
            </CardContent>
          </Card>

          {agency.disciplinaryActions.length > 0 && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Disciplinary history</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {agency.disciplinaryActions.map((action) => (
                    <li key={action.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={action.type} />
                        <StatusBadge status={action.status} showIcon={false} />
                        <Link
                          href={`/admin/disciplinary/${action.id}`}
                          className="font-mono text-xs text-muted-foreground hover:text-primary hover:underline"
                        >
                          {action.referenceNumber}
                        </Link>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDate(action.effectiveFrom)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium">{action.violation}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {action.decision}
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Documents ────────────────────────────────────────────────── */}
        <TabsContent value="documents">
          <Card>
            <CardContent className="p-5">
              {agency.documents.length === 0 ? (
                <EmptyState icon={FileText} title="No documents on file" compact />
              ) : (
                <ul className="divide-y divide-border">
                  {agency.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <FileText
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{humanizeEnum(doc.type)}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {doc.fileName} · {formatBytes(doc.fileSize)}
                          {doc.expiryDate && ` · expires ${formatDate(doc.expiryDate)}`}
                        </p>
                        {doc.reviewNote && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Note: {doc.reviewNote}
                          </p>
                        )}
                      </div>
                      <StatusBadge status={doc.status} />
                      <Button asChild variant="outline" size="sm">
                        <a href={`/api/files/${doc.fileKey}`} target="_blank" rel="noreferrer">
                          <Download className="size-3.5" />
                          View
                        </a>
                      </Button>
                      {canEdit && (
                        <DocumentReview
                          documentId={doc.id}
                          status={doc.status}
                          expiryDate={
                            doc.expiryDate
                              ? doc.expiryDate.toISOString().slice(0, 10)
                              : null
                          }
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Staff ────────────────────────────────────────────────────── */}
        <TabsContent value="staff">
          <StaffManager
            agencyId={agency.id}
            staff={agency.staff}
            canManage={canEdit}
          />
        </TabsContent>

        {/* ── Membership ───────────────────────────────────────────────── */}
        <TabsContent value="membership">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Membership terms</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {agency.memberships.map((m) => (
                    <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={m.status} />
                        <Badge variant="outline">{humanizeEnum(m.type)}</Badge>
                        <BooleanBadge
                          value={m.feePaid}
                          trueLabel="Fee paid"
                          falseLabel="Fee due"
                        />
                      </div>
                      <p className="mt-1.5 text-sm">
                        {formatDate(m.startDate)} — {formatDate(m.expiryDate)}
                      </p>
                      {m.certificateSerial && (
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          Certificate {m.certificateSerial}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Payments</CardTitle>
              </CardHeader>
              <CardContent>
                {agency.payments.length === 0 ? (
                  <EmptyState title="No payments recorded" compact />
                ) : (
                  <ul className="divide-y divide-border">
                    {agency.payments.map((payment) => (
                      <li
                        key={payment.id}
                        className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">
                            {formatCurrency(payment.amount.toString(), payment.currency)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            <span className="font-mono">{payment.referenceNumber}</span> ·{" "}
                            {humanizeEnum(payment.type)} · {formatDate(payment.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={payment.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Policies ─────────────────────────────────────────────────── */}
        <TabsContent value="policies">
          <Card>
            <CardContent className="p-5">
              {agency.policyAcceptances.length === 0 ? (
                <EmptyState
                  title="No policy acceptances recorded"
                  description="Acceptances are recorded when the agency owner acknowledges a policy version."
                  compact
                />
              ) : (
                <ul className="divide-y divide-border">
                  {agency.policyAcceptances.map((record) => (
                    <li key={record.id} className="py-3 first:pt-0 last:pb-0">
                      <p className="text-sm font-medium">
                        {record.policyVersion.policy.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Version {record.versionLabel} · accepted by {record.user.name} on{" "}
                        {formatDate(record.acceptedAt)}
                        {record.ipAddress && ` · IP ${record.ipAddress}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Activity ─────────────────────────────────────────────────── */}
        <TabsContent value="activity">
          <Card>
            <CardContent className="p-5">
              <ActivityTimeline
                items={timeline}
                emptyTitle="No recorded administrative activity for this agency"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Edit ─────────────────────────────────────────────────────── */}
        {canEdit && (
          <TabsContent value="edit">
            <AgencyEditForm
              agency={{
                id: agency.id,
                name: agency.name,
                legalName: agency.legalName,
                yearEstablished: agency.yearEstablished,
                tradeLicenseNo: agency.tradeLicenseNo,
                tinNumber: agency.tinNumber,
                companyRegNo: agency.companyRegNo,
                binNumber: agency.binNumber,
                officeAddress: agency.officeAddress,
                city: agency.city,
                district: agency.district,
                postalCode: agency.postalCode,
                phone: agency.phone,
                email: agency.email,
                website: agency.website,
                facebookUrl: agency.facebookUrl,
                ownerName: agency.ownerName,
                ownerNid: agency.ownerNid,
                ownerPassport: agency.ownerPassport,
                ownerPhone: agency.ownerPhone,
                ownerEmail: agency.ownerEmail,
                isPubliclyListed: agency.isPubliclyListed,
                internalNotes: agency.internalNotes,
              }}
            />
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Detail({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm ${mono ? "font-mono" : ""}`}>
        {value || <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
