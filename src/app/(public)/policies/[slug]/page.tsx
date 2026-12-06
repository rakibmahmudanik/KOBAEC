import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { formatDate, humanizeEnum } from "@/lib/utils";
import { policyPdfUrl } from "@/lib/policy-pdf";
import { DocumentReader } from "@/components/shared/document-reader";
import { JsonLd, breadcrumbSchema } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const revalidate = 600;

const getCachedPolicy = unstable_cache(
  async (slug: string) => {
    return prisma.policy.findFirst({
      where: { slug, deletedAt: null, isPublic: true },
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
            versionNumber: true,
            status: true,
            content: true,
            changeSummary: true,
            publishedAt: true,
            effectiveAt: true,
            supersededAt: true,
            pdfFileKey: true,
          },
        },
      },
    });
  },
  ["public-policy-detail"],
  { revalidate: 600, tags: ["policies"] },
);

const getPolicy = cache((slug: string) => getCachedPolicy(slug));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = await getPolicy(slug);
  if (!policy) {
    return pageMetadata({
      title: "Policy not found",
      description: "Requested policy document could not be found.",
      path: `/policies/${slug}`,
      noIndex: true,
    });
  }

  return pageMetadata({
    title: policy.title,
    description:
      policy.summary ??
      `${policy.title} — a published KOBAEC policy binding on all member agencies.`,
    path: `/policies/${policy.slug}`,
  });
}

export default async function PublicPolicyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const { slug } = await params;
  const { v } = await searchParams;

  const policy = await getPolicy(slug);
  if (!policy) notFound();

  const current = policy.versions.find((ver) => ver.status === "PUBLISHED");
  const selected = v
    ? (policy.versions.find((ver) => ver.version === v) ?? current)
    : current;

  if (!selected) notFound();

  const isHistorical = selected.id !== current?.id;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Policies", path: "/policies" },
          { name: policy.title, path: `/policies/${policy.slug}` },
        ])}
      />
      <Link
        href="/policies"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All policies
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(policy.category)}</Badge>
        <Badge variant="secondary">Version {selected.version}</Badge>
        <StatusBadge status={selected.status} />
      </div>

      <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{policy.title}</h1>

      {policy.summary && (
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {policy.summary}
        </p>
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
        {selected.supersededAt && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Superseded
            </dt>
            <dd className="mt-0.5 font-medium">{formatDate(selected.supersededAt)}</dd>
          </div>
        )}
      </dl>

      {isHistorical && (
        <Card className="mt-5 border-amber-200 dark:border-amber-900">
          <CardContent className="p-4 text-sm">
            You are reading an archived version of this policy.{" "}
            <Link href={`/policies/${policy.slug}`} className="font-medium text-primary hover:underline">
              View the current version ({current?.version})
            </Link>
            .
          </CardContent>
        </Card>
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

      <article className="prose-kobaec mt-8">
        <PolicyContent content={selected.content} />
      </article>

      {/* The attached document is read on the page, not handed over as a
          download — for the rules it is the authoritative text, so it should
          not take a round trip through someone's downloads folder. */}
      {selected.pdfFileKey && (
        <DocumentReader
          src={policyPdfUrl(selected.pdfFileKey)}
          title={`${policy.title} — full document`}
          className="mt-8"
          initialHeight={720}
        />
      )}

      {/* Version history — the archive is the point, so it is on the page. */}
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
                  href={`/policies/${policy.slug}?v=${version.version}`}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm hover:bg-accent"
                >
                  <span className="font-medium">Version {version.version}</span>
                  <StatusBadge status={version.status} showIcon={false} />
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatDate(version.publishedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
