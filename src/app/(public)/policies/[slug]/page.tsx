import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { humanizeEnum } from "@/lib/utils";
import { policyPdfUrl } from "@/lib/policy-pdf";
import { PolicyContent, extractPolicySections } from "@/components/shared/policy-content";
import { DocumentReader } from "@/components/shared/document-reader";
import { PrintButton } from "@/components/shared/print-button";
import {
  Container,
  Facts,
  Notice,
  StatusBadge,
  formatDate,
  buttonClass,
} from "@/components/kit";

export const revalidate = 600;

async function getPolicy(slug: string) {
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
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = await getPolicy(slug);
  if (!policy) return { title: "Policy not found" };

  return {
    title: policy.title,
    description:
      policy.summary ??
      `${policy.title} — a published KOBAEC policy binding on all member agencies.`,
  };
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
  const sections = extractPolicySections(selected.content);
  const pdfUrl = selected.pdfFileKey ? policyPdfUrl(selected.pdfFileKey) : null;

  return (
    <Container className="py-12 md:py-16">
      <div className="no-print mb-6">
        <Link href="/policies" className="text-small text-muted-foreground hover:text-foreground">
          ← All policies
        </Link>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,44rem)_15rem] lg:items-start lg:gap-12">
        <article className="max-w-reading">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={selected.status} />
            <span className="text-caption text-muted-foreground">
              {humanizeEnum(policy.category)} · Version {selected.version}
            </span>
          </div>

          <h1 className="mt-3 text-h1 font-semibold">{policy.title}</h1>

          {policy.summary && (
            <p className="mt-3 text-body text-muted-foreground">{policy.summary}</p>
          )}

          <div className="mt-6">
            <Facts
              items={[
                {
                  label: "Effective date",
                  value: selected.effectiveAt ? formatDate(selected.effectiveAt) : "—",
                },
                {
                  label: "Published",
                  value: selected.publishedAt ? formatDate(selected.publishedAt) : "—",
                },
                ...(selected.supersededAt
                  ? [{ label: "Superseded", value: formatDate(selected.supersededAt) }]
                  : []),
              ]}
            />
          </div>

          <div className="no-print mt-4 flex flex-wrap items-center gap-3">
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noreferrer"
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                Open PDF
              </a>
            )}
            <PrintButton />
          </div>

          {isHistorical && (
            <div className="mt-6">
              <Notice tone="warning" title="Archived policy version">
                You are reading an archived version of this policy.{" "}
                <Link href={`/policies/${policy.slug}`} className="font-medium underline underline-offset-4">
                  View current version ({current?.version})
                </Link>
                .
              </Notice>
            </div>
          )}

          {selected.changeSummary && (
            <div className="mt-6 rounded-card border bg-card p-4">
              <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
                Change summary
              </p>
              <p className="mt-1 text-small">{selected.changeSummary}</p>
            </div>
          )}

          <div className="mt-8">
            <PolicyContent content={selected.content} />
          </div>

          {pdfUrl && (
            <div className="no-print mt-8">
              <DocumentReader
                src={pdfUrl}
                title={`${policy.title} — full document`}
                initialHeight={720}
              />
            </div>
          )}

          {policy.versions.length > 1 && (
            <section className="no-print mt-12 border-t pt-8">
              <h2 className="text-h3 font-semibold">Version history</h2>
              <ul className="mt-3 divide-y rounded-card border bg-card">
                {policy.versions.map((version) => (
                  <li key={version.id}>
                    <Link
                      href={`/policies/${policy.slug}?v=${version.version}`}
                      aria-current={version.id === selected.id ? "page" : undefined}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-small transition-colors duration-[120ms] hover:bg-accent aria-[current=page]:bg-accent aria-[current=page]:font-medium"
                    >
                      <span className="flex items-center gap-2">
                        <span>Version {version.version}</span>
                        <StatusBadge status={version.status} />
                      </span>
                      <span className="text-caption text-muted-foreground">
                        {version.publishedAt ? formatDate(version.publishedAt) : "—"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        {(sections.length > 0 || policy.versions.length > 1) && (
          <aside className="no-print mt-10 hidden space-y-8 lg:sticky lg:top-24 lg:mt-0 lg:block">
            {sections.length > 0 && (
              <nav aria-label="Policy sections" className="border-l pl-4">
                <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
                  On this page
                </p>
                <ul className="mt-3 grid gap-2 text-small">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="text-muted-foreground transition-colors duration-[120ms] hover:text-foreground"
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            {policy.versions.length > 1 && (
              <nav aria-label="Policy versions" className="border-l pl-4">
                <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
                  Versions
                </p>
                <ul className="mt-3 grid gap-2 text-small">
                  {policy.versions.map((version) => (
                    <li key={version.id}>
                      <Link
                        href={`/policies/${policy.slug}?v=${version.version}`}
                        aria-current={version.id === selected.id ? "page" : undefined}
                        className="text-muted-foreground transition-colors duration-[120ms] hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground"
                      >
                        Version {version.version}
                        {version.status === "PUBLISHED" ? " (current)" : ""}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}
      </div>
    </Container>
  );
}
