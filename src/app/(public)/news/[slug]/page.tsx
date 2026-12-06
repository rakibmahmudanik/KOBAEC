import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip, Download } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { articleSchema, breadcrumbSchema, JsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate, humanizeEnum, formatBytes } from "@/lib/utils";

export const revalidate = 300;

const getCachedAnnouncement = unstable_cache(
  async (slug: string) => {
    return prisma.announcement.findFirst({
      where: {
        slug,
        deletedAt: null,
        isPublic: true,
        publishedAt: { not: null, lte: new Date() },
      },
      select: {
        id: true,
        title: true,
        summary: true,
        content: true,
        priority: true,
        category: true,
        publishedAt: true,
        author: { select: { name: true } },
        attachments: {
          where: { deletedAt: null },
          select: { id: true, fileKey: true, fileName: true, fileSize: true },
        },
      },
    });
  },
  ["public-news-detail"],
  { revalidate: 300, tags: ["announcements"] },
);

const getAnnouncement = cache((slug: string) => getCachedAnnouncement(slug));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getAnnouncement(slug);
  if (!item) {
    return pageMetadata({
      title: "Announcement not found",
      description: "Requested announcement could not be found.",
      path: `/news/${slug}`,
      noIndex: true,
    });
  }

  return pageMetadata({
    title: item.title,
    description:
      item.summary ??
      `${item.title} — official KOBAEC notice and announcement.`,
    path: `/news/${slug}`,
  });
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await getAnnouncement(slug);
  if (!item) notFound();

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "News", path: "/news" },
          { name: item.title, path: `/news/${slug}` },
        ])}
      />
      {item.publishedAt && (
        <JsonLd
          data={articleSchema({
            title: item.title,
            path: `/news/${slug}`,
            published: item.publishedAt,
          })}
        />
      )}
      <Link
        href="/news"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All announcements
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={item.priority} />
        <Badge variant="outline">{humanizeEnum(item.category)}</Badge>
      </div>

      <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
        {item.title}
      </h1>

      <p className="mt-3 text-sm text-muted-foreground">
        Published{" "}
        <time dateTime={item.publishedAt ? new Date(item.publishedAt).toISOString() : undefined}>
          {formatDate(item.publishedAt)}
        </time>
        {item.author && <> · {item.author.name}</>}
      </p>

      {item.summary && (
        <p className="mt-5 border-l-2 border-brand-300 pl-4 text-base leading-relaxed text-muted-foreground dark:border-brand-700">
          {item.summary}
        </p>
      )}

      <div className="mt-8">
        <PolicyContent content={item.content} />
      </div>

      {item.attachments.length > 0 && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <Paperclip className="size-4" aria-hidden="true" />
            Attachments
          </h2>

          <ul className="mt-3 space-y-2">
            {item.attachments.map((file) => (
              <li key={file.id}>
                <a
                  href={`/api/files/${file.fileKey}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm hover:bg-accent"
                >
                  <Download className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{file.fileName}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatBytes(file.fileSize)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
