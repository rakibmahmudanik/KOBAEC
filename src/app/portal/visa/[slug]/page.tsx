import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pin, Download, Eye, Paperclip } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { getVisaArticle, recordArticleView } from "@/actions/visa";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { PolicyContent } from "@/components/shared/policy-content";
import { formatDate, formatBytes, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Visa knowledge" };
export const dynamic = "force-dynamic";

export default async function PortalVisaArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAuth();
  const { slug } = await params;

  const article = await getVisaArticle(slug);
  if (!article) notFound();

  void recordArticleView(article.id);

  // Procedure articles carry the highest risk of being read as settled fact,
  // so they get an explicit currency warning rather than a generic one.
  const isProcedural = [
    "EMBASSY_PROCEDURES",
    "IMMIGRATION",
    "VISA_ISSUANCE_NUMBER",
  ].includes(article.category);

  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href="/portal/visa"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Visa knowledge centre
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {article.isPinned && (
          <Badge variant="secondary">
            <Pin className="size-3" aria-hidden="true" />
            Pinned
          </Badge>
        )}
        <Link href={`/portal/visa?category=${article.category}`}>
          <Badge variant="outline">{humanizeEnum(article.category)}</Badge>
        </Link>
      </div>

      <PageHeader title={article.title} />

      <p className="mb-6 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
        <span>Published {formatDate(article.publishedAt)}</span>
        <span>· Updated {relativeTime(article.updatedAt)}</span>
        {article.author && <span>· {article.author.name}</span>}
        <span className="flex items-center gap-1">
          · <Eye className="size-3.5" aria-hidden="true" />
          {article.viewCount} views
        </span>
      </p>

      {article.summary && (
        <p className="mb-6 border-l-2 border-brand-300 pl-4 leading-relaxed text-muted-foreground dark:border-brand-700">
          {article.summary}
        </p>
      )}

      {isProcedural && (
        <Alert variant="warning" className="mb-6" title="Check currency before relying on this">
          Embassy and immigration procedure changes without notice, and this article
          reflects the position as last confirmed on{" "}
          {formatDate(article.updatedAt)}. Verify against the current embassy notice before
          advising a student or booking an appointment.
        </Alert>
      )}

      <PolicyContent content={article.content} />

      {article.attachments.length > 0 && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <Paperclip className="size-4" aria-hidden="true" />
            Source documents
          </h2>

          <ul className="mt-3 space-y-2">
            {article.attachments.map((file) => (
              <li key={file.id}>
                <a
                  href={`/api/files/${file.fileKey}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm hover:bg-accent"
                >
                  <Download
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {file.caption ?? file.fileName}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatBytes(file.fileSize)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Alert variant="info" className="mt-8">
        Nothing here authorises a member agency to guarantee a visa outcome. The
        Advertisement Policy prohibits guaranteed-outcome claims regardless of what this
        article says about likelihood.
      </Alert>
    </article>
  );
}
