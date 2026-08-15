import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ScrollText, CheckCircle2, Clock, History, ExternalLink } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PolicyContent } from "@/components/shared/policy-content";
import { PublishVersionForm } from "@/app/admin/policies/[slug]/publish-version-form";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Policy" };
export const dynamic = "force-dynamic";

export default async function AdminPolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requirePermission("policies.view");
  const { slug } = await params;

  const policy = await prisma.policy.findFirst({
    where: { slug, deletedAt: null },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          author: { select: { name: true } },
          _count: { select: { acceptances: true } },
        },
      },
    },
  });

  if (!policy) notFound();

  const current = policy.versions.find((v) => v.status === "PUBLISHED");

  const [accepted, pending] = current
    ? await Promise.all([
        prisma.policyAcceptance.findMany({
          where: { policyVersionId: current.id },
          orderBy: { acceptedAt: "desc" },
          select: {
            id: true,
            acceptedAt: true,
            ipAddress: true,
            agency: { select: { id: true, name: true, membershipId: true } },
            user: { select: { name: true } },
          },
        }),
        prisma.agency.findMany({
          where: {
            deletedAt: null,
            status: "ACTIVE",
            policyAcceptances: { none: { policyVersionId: current.id } },
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true, membershipId: true, email: true },
        }),
      ])
    : [[], []];

  return (
    <>
      <PageHeader
        title={policy.title}
        description={policy.summary ?? undefined}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Policies", href: "/admin/policies" },
          { label: policy.title },
        ]}
        actions={
          policy.isPublic ? (
            <Button asChild variant="outline">
              <Link href={`/policies/${policy.slug}`} target="_blank">
                <ExternalLink className="size-4" />
                Public page
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(policy.category)}</Badge>
        {policy.isPublic && <Badge variant="info">Public</Badge>}
        {current && <StatusBadge status={current.status} />}
        {current?.requiresAcknowledgement && (
          <Badge variant="warning">Acknowledgement required</Badge>
        )}
        <span className="text-sm text-muted-foreground">
          Current version {current?.version ?? "none"}
        </span>
      </div>

      <Tabs defaultValue="content">
        <TabsList>
          <TabsTrigger value="content">Current text</TabsTrigger>
          <TabsTrigger value="acceptance">
            Acceptance ({accepted.length} / {accepted.length + pending.length})
          </TabsTrigger>
          <TabsTrigger value="versions">Versions ({policy.versions.length})</TabsTrigger>
          {user.permissions.has("policies.publish") && (
            <TabsTrigger value="publish">Publish new version</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="content">
          <Card>
            <CardContent className="p-6">
              {current ? (
                <>
                  <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-2 border-b border-border pb-4 text-sm">
                    <Meta label="Version" value={current.version} />
                    <Meta label="Published" value={formatDate(current.publishedAt)} />
                    <Meta label="Effective" value={formatDate(current.effectiveAt)} />
                    <Meta label="Author" value={current.author?.name ?? "—"} />
                  </dl>
                  <PolicyContent content={current.content} />
                </>
              ) : (
                <EmptyState
                  icon={ScrollText}
                  title="No published version"
                  description="Publish a version to make this policy binding on member agencies."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="acceptance">
          {!current?.requiresAcknowledgement ? (
            <Card>
              <CardContent className="p-6">
                <EmptyState
                  title="This version does not require acknowledgement"
                  description="Members can read it, but no formal acceptance is tracked. Publish a version with acknowledgement required to track it."
                  compact
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2
                      className="size-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    Accepted ({accepted.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {accepted.length === 0 ? (
                    <EmptyState title="No acceptances yet" compact />
                  ) : (
                    <ul className="divide-y divide-border">
                      {accepted.map((record) => (
                        <li key={record.id} className="py-2.5 first:pt-0 last:pb-0">
                          <Link
                            href={`/admin/members/${record.agency.id}`}
                            className="block hover:opacity-80"
                          >
                            <p className="text-sm font-medium">{record.agency.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="font-mono">{record.agency.membershipId}</span>{" "}
                              · {record.user.name} · {formatDate(record.acceptedAt)}
                              {record.ipAddress && ` · ${record.ipAddress}`}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock
                      className="size-4 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    Pending ({pending.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {pending.length === 0 ? (
                    <EmptyState
                      title="Every active member has accepted"
                      description="No outstanding acknowledgements for this version."
                      compact
                    />
                  ) : (
                    <ul className="divide-y divide-border">
                      {pending.map((agency) => (
                        <li key={agency.id} className="py-2.5 first:pt-0 last:pb-0">
                          <Link
                            href={`/admin/members/${agency.id}`}
                            className="block hover:opacity-80"
                          >
                            <p className="text-sm font-medium">{agency.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="font-mono">{agency.membershipId}</span> ·{" "}
                              {agency.email}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="versions">
          <Card>
            <CardContent className="p-5">
              <ul className="divide-y divide-border">
                {policy.versions.map((version) => (
                  <li key={version.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <History className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="font-medium">Version {version.version}</span>
                      <StatusBadge status={version.status} showIcon={false} />
                      {version.requiresAcknowledgement && (
                        <Badge variant="warning">Acknowledgement required</Badge>
                      )}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {formatDate(version.publishedAt)}
                      </span>
                    </div>
                    {version.changeSummary && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {version.changeSummary}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {version._count.acceptances} acceptances ·{" "}
                      {version.author?.name ?? "—"}
                      {version.supersededAt &&
                        ` · superseded ${formatDate(version.supersededAt)}`}
                    </p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        {user.permissions.has("policies.publish") && (
          <TabsContent value="publish">
            <PublishVersionForm
              policyId={policy.id}
              policyTitle={policy.title}
              currentVersion={current?.version ?? null}
              currentContent={current?.content ?? ""}
            />
          </TabsContent>
        )}
      </Tabs>
    </>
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
