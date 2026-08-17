import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History, Download, CheckCircle2 } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { AcceptPolicyCard } from "@/app/portal/policies/accept-policy-card";
import { formatDate, humanizeEnum, daysUntil } from "@/lib/utils";
import { policyPdfUrl } from "@/lib/policy-pdf";

export const metadata: Metadata = { title: "Policy" };
export const dynamic = "force-dynamic";

export default async function PortalPolicyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const user = await requireAuth();
  const { slug } = await params;
  const { v } = await searchParams;
  const agencyId = user.agencyId!;

  const policy = await prisma.policy.findFirst({
    where: { slug, deletedAt: null },
    select: {
      id: true,
      slug: true,
      title: true,
      category: true,
      summary: true,
      versions: {
        orderBy: { versionNumber: "desc" },
        select: {
          id: true,
          version: true,
          status: true,
          content: true,
          changeSummary: true,
          publishedAt: true,
          effectiveAt: true,
          supersededAt: true,
          pdfFileKey: true,
          requiresAcknowledgement: true,
          acknowledgementDeadline: true,
          acceptances: {
            where: { agencyId },
            select: {
              id: true,
              acceptedAt: true,
              versionLabel: true,
              user: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!policy) notFound();

  const current = policy.versions.find((ver) => ver.status === "PUBLISHED");
  const selected = v
    ? (policy.versions.find((ver) => ver.version === v) ?? current)
    : current;

  if (!selected) notFound();

  const acceptance = selected.acceptances[0];
  const isHistorical = selected.id !== current?.id;
  const needsAcceptance =
    !isHistorical && selected.requiresAcknowledgement && !acceptance;

  const deadlineDays = selected.acknowledgementDeadline
    ? daysUntil(selected.acknowledgementDeadline)
    : null;

  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href="/portal/policies"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All policies
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(policy.category)}</Badge>
        <Badge variant="secondary">Version {selected.version}</Badge>
        <StatusBadge status={selected.status} />
        {acceptance && (
          <Badge variant="success">
            <CheckCircle2 className="size-3" aria-hidden="true" />
            Accepted
          </Badge>
        )}
      </div>

      <h1 className="mt-3 text-2xl font-bold tracking-tight">{policy.title}</h1>

      {policy.summary && (
        <p className="mt-3 leading-relaxed text-muted-foreground">{policy.summary}</p>
      )}

      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-y border-border py-4 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">Effective</dt>
          <dd className="mt-0.5 font-medium">{formatDate(selected.effectiveAt)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">Published</dt>
          <dd className="mt-0.5 font-medium">{formatDate(selected.publishedAt)}</dd>
        </div>
        {acceptance && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Accepted by your agency
            </dt>
            <dd className="mt-0.5 font-medium">
              {formatDate(acceptance.acceptedAt)} · {acceptance.user.name}
            </dd>
          </div>
        )}
      </dl>

      {isHistorical && (
        <Alert variant="warning" className="mt-5" title="Archived version">
          You are reading an archived version.{" "}
          <Link href={`/portal/policies/${policy.slug}`} className="font-medium underline">
            View the current version ({current?.version})
          </Link>
          .
        </Alert>
      )}

      {selected.changeSummary && (
        <Card className="mt-5">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Change summary
            </p>
            <p className="mt-1 text-sm">{selected.changeSummary}</p>
          </CardContent>
        </Card>
      )}

      {selected.pdfFileKey && (
        <Button asChild variant="outline" size="sm" className="mt-5">
          <a href={policyPdfUrl(selected.pdfFileKey)} target="_blank" rel="noreferrer">
            <Download className="size-3.5" />
            Download PDF
          </a>
        </Button>
      )}

      <div className="mt-8">
        <PolicyContent content={selected.content} />
      </div>

      {needsAcceptance && (
        <div className="mt-10">
          <AcceptPolicyCard
            versionId={selected.id}
            title={policy.title}
            category={humanizeEnum(policy.category)}
            version={selected.version}
            slug={policy.slug}
            changeSummary={selected.changeSummary}
            publishedAt={selected.publishedAt ? formatDate(selected.publishedAt) : null}
            effectiveAt={selected.effectiveAt ? formatDate(selected.effectiveAt) : null}
            deadlineLabel={
              deadlineDays === null
                ? null
                : deadlineDays >= 0
                  ? `Acknowledge within ${deadlineDays} days`
                  : `Overdue by ${Math.abs(deadlineDays)} days`
            }
            deadlineOverdue={deadlineDays !== null && deadlineDays < 0}
            canAccept={user.permissions.has("policies.accept")}
          />
        </div>
      )}

      {policy.versions.length > 1 && (
        <section className="mt-12 border-t border-border pt-8">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <History className="size-4" aria-hidden="true" />
            Version history
          </h2>

          <ul className="mt-4 space-y-2">
            {policy.versions.map((version) => (
              <li key={version.id}>
                <Link
                  href={`/portal/policies/${policy.slug}?v=${version.version}`}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm hover:bg-accent"
                >
                  <span className="font-medium">Version {version.version}</span>
                  <StatusBadge status={version.status} showIcon={false} />
                  {version.acceptances.length > 0 && (
                    <Badge variant="success">Accepted</Badge>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatDate(version.publishedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
