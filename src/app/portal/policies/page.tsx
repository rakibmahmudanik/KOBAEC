import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText, CheckCircle2, Clock } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { getPendingPolicyVersions } from "@/lib/queries/portal";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { AcceptPolicyCard } from "@/app/portal/policies/accept-policy-card";
import { formatDate, humanizeEnum, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Policies" };
export const dynamic = "force-dynamic";

export default async function PortalPoliciesPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;
  const canAccept = user.permissions.has("policies.accept");

  const [pending, accepted, allPolicies] = await Promise.all([
    getPendingPolicyVersions(agencyId),
    prisma.policyAcceptance.findMany({
      where: { agencyId },
      orderBy: { acceptedAt: "desc" },
      select: {
        id: true,
        versionLabel: true,
        acceptedAt: true,
        user: { select: { name: true } },
        policyVersion: {
          select: {
            id: true,
            status: true,
            policy: { select: { slug: true, title: true, category: true } },
          },
        },
      },
    }),
    prisma.policy.findMany({
      where: {
        deletedAt: null,
        versions: { some: { status: "PUBLISHED" } },
      },
      orderBy: [{ displayOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        summary: true,
        versions: {
          where: { status: "PUBLISHED" },
          take: 1,
          select: {
            id: true,
            version: true,
            publishedAt: true,
            effectiveAt: true,
            requiresAcknowledgement: true,
          },
        },
      },
    }),
  ]);

  const acceptedVersionIds = new Set(accepted.map((a) => a.policyVersion.id));

  return (
    <>
      <PageHeader
        title="KOBAEC policies"
        description="The standards your agency operates under. Policies marked as requiring acknowledgement must be formally accepted by the agency owner."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Policies" }]}
      />

      {/* ── Awaiting acknowledgement ────────────────────────────────────── */}
      {pending.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <Clock className="size-4" aria-hidden="true" />
            Awaiting your acknowledgement ({pending.length})
          </h2>

          {!canAccept && (
            <Alert variant="info" className="mb-4">
              Only the agency owner account can record acceptance. Ask your owner to sign
              in and complete these.
            </Alert>
          )}

          <div className="space-y-4">
            {pending.map((version) => {
              const deadlineDays = version.acknowledgementDeadline
                ? daysUntil(version.acknowledgementDeadline)
                : null;

              return (
                <AcceptPolicyCard
                  key={version.id}
                  versionId={version.id}
                  title={version.policy.title}
                  category={humanizeEnum(version.policy.category)}
                  version={version.version}
                  slug={version.policy.slug}
                  changeSummary={version.changeSummary}
                  publishedAt={version.publishedAt ? formatDate(version.publishedAt) : null}
                  effectiveAt={version.effectiveAt ? formatDate(version.effectiveAt) : null}
                  deadlineLabel={
                    deadlineDays === null
                      ? null
                      : deadlineDays >= 0
                        ? `Acknowledge within ${deadlineDays} days`
                        : `Overdue by ${Math.abs(deadlineDays)} days`
                  }
                  deadlineOverdue={deadlineDays !== null && deadlineDays < 0}
                  canAccept={canAccept}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* ── All current policies ────────────────────────────────────────── */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Current policies
        </h2>

        {allPolicies.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No policies published yet"
            description="KOBAEC policies will appear here once published by the secretariat."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {allPolicies.map((policy) => {
              const current = policy.versions[0];
              const isAccepted = current ? acceptedVersionIds.has(current.id) : false;

              return (
                <Link
                  key={policy.id}
                  href={`/portal/policies/${policy.slug}`}
                  className="group"
                >
                  <Card className="h-full transition-shadow group-hover:shadow-md">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <Badge variant="outline">{humanizeEnum(policy.category)}</Badge>
                        {current?.requiresAcknowledgement &&
                          (isAccepted ? (
                            <Badge variant="success">
                              <CheckCircle2 className="size-3" aria-hidden="true" />
                              Accepted
                            </Badge>
                          ) : (
                            <Badge variant="warning">Acceptance required</Badge>
                          ))}
                      </div>

                      <h3 className="mt-3 font-semibold leading-snug group-hover:text-primary">
                        {policy.title}
                      </h3>

                      {policy.summary && (
                        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                          {policy.summary}
                        </p>
                      )}

                      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                        <span>Version {current?.version ?? "—"}</span>
                        <span>
                          Effective{" "}
                          {current?.effectiveAt ? formatDate(current.effectiveAt) : "—"}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Acceptance history ──────────────────────────────────────────── */}
      <section className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle>Your acceptance record</CardTitle>
          </CardHeader>
          <CardContent>
            {accepted.length === 0 ? (
              <EmptyState
                icon={ScrollText}
                title="No policies accepted yet"
                description="Acceptances are recorded permanently against the exact policy version."
                compact
              />
            ) : (
              <ul className="divide-y divide-border">
                {accepted.map((record) => (
                  <li
                    key={record.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0"
                  >
                    <CheckCircle2
                      className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {record.policyVersion.policy.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Version {record.versionLabel} · accepted by {record.user.name} on{" "}
                        {formatDate(record.acceptedAt)}
                      </span>
                    </span>
                    <StatusBadge status={record.policyVersion.status} showIcon={false} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );
}
