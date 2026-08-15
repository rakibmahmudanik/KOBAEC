import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText, Users, Clock } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Policies" };
export const dynamic = "force-dynamic";

export default async function AdminPoliciesPage() {
  const user = await requirePermission("policies.view");

  const [policies, activeMemberCount] = await Promise.all([
    prisma.policy.findMany({
      where: { deletedAt: null },
      orderBy: [{ displayOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        summary: true,
        isPublic: true,
        versions: {
          orderBy: { versionNumber: "desc" },
          select: {
            id: true,
            version: true,
            status: true,
            publishedAt: true,
            requiresAcknowledgement: true,
            _count: { select: { acceptances: true } },
          },
        },
      },
    }),
    prisma.agency.count({ where: { deletedAt: null, status: "ACTIVE" } }),
  ]);

  return (
    <>
      <PageHeader
        title="Policies"
        description="Published standards binding on member agencies. Versions are immutable once published — changes are issued as a new version."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Policies" }]}
        actions={
          user.permissions.has("policies.create") ? (
            <Button asChild>
              <Link href="/admin/policies/new">New policy</Link>
            </Button>
          ) : undefined
        }
      />

      {policies.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No policies created yet"
          description="Create a policy, then publish its first version to make it binding on members."
        />
      ) : (
        <div className="space-y-4">
          {policies.map((policy) => {
            const current = policy.versions.find((v) => v.status === "PUBLISHED");
            const accepted = current?._count.acceptances ?? 0;
            const pending = current?.requiresAcknowledgement
              ? Math.max(0, activeMemberCount - accepted)
              : 0;

            return (
              <Card key={policy.id}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
                      <ScrollText className="size-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{humanizeEnum(policy.category)}</Badge>
                        {current && <StatusBadge status={current.status} />}
                        {policy.isPublic && <Badge variant="secondary">Public</Badge>}
                        {current?.requiresAcknowledgement && (
                          <Badge variant="info">Acknowledgement required</Badge>
                        )}
                      </div>

                      <h2 className="mt-2 font-semibold">
                        <Link
                          href={`/admin/policies/${policy.slug}`}
                          className="hover:text-primary hover:underline"
                        >
                          {policy.title}
                        </Link>
                      </h2>

                      {policy.summary && (
                        <p className="mt-1 text-sm text-muted-foreground">{policy.summary}</p>
                      )}

                      <p className="mt-2 text-xs text-muted-foreground">
                        {policy.versions.length}{" "}
                        {policy.versions.length === 1 ? "version" : "versions"} · current{" "}
                        {current?.version ?? "none"} · published{" "}
                        {formatDate(current?.publishedAt)}
                      </p>
                    </div>

                    {/* Acceptance tracking — the number that actually matters. */}
                    {current?.requiresAcknowledgement && (
                      <div className="flex gap-4 rounded-lg border border-border bg-muted/40 p-3 sm:flex-col sm:gap-2">
                        <div className="flex items-center gap-2">
                          <Users className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span className="text-sm">
                            <strong className="tabular-nums">{accepted}</strong> accepted
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock
                            className={
                              pending > 0
                                ? "size-3.5 text-amber-600 dark:text-amber-400"
                                : "size-3.5 text-muted-foreground"
                            }
                            aria-hidden="true"
                          />
                          <span className="text-sm">
                            <strong className="tabular-nums">{pending}</strong> pending
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
