import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { PolicyContent } from "@/components/shared/policy-content";
import { formatBytes, humanizeEnum } from "@/lib/utils";
import { Container, StatusBadge, formatDate } from "@/components/kit";

export const revalidate = 300;

async function getAnnouncement(slug: string) {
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
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getAnnouncement(slug);
  if (!item) return { title: "Announcement not found" };

  return {
    title: item.title,
    description: item.summary ?? undefined,
    openGraph: { title: item.title, description: item.summary ?? undefined },
  };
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
    <Container className="py-12 md:py-16">
      <article className="max-w-reading">
        <div className="mb-6">
          <Link href="/news" className="text-small text-muted-foreground hover:text-foreground">
            ← All announcements
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={item.priority} />
          <span className="text-caption text-muted-foreground">
            {humanizeEnum(item.category)}
          </span>
        </div>

        <h1 className="mt-3 text-h1 font-semibold">{item.title}</h1>

        <p className="mt-3 text-small text-muted-foreground">
          Published{" "}
          {item.publishedAt && (
            <time dateTime={item.publishedAt.toISOString()}>
              {formatDate(item.publishedAt)}
            </time>
          )}
          {item.author && ` · ${item.author.name}`}
        </p>

        {item.summary && (
          <p className="mt-6 border-l-2 border-primary pl-4 text-body text-muted-foreground">
            {item.summary}
          </p>
        )}

        <div className="mt-8">
          <PolicyContent content={item.content} />
        </div>

        {item.attachments.length > 0 && (
          <section className="mt-10 border-t pt-6">
            <h2 className="text-h3 font-semibold">Attachments</h2>
            <ul className="mt-3 divide-y rounded-card border bg-card">
              {item.attachments.map((file) => (
                <li key={file.id}>
                  <a
                    href={`/api/files/${file.fileKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 px-4 py-3 text-small transition-colors duration-[120ms] hover:bg-accent"
                  >
                    <span className="min-w-0 truncate font-medium">{file.fileName}</span>
                    <span className="shrink-0 text-caption text-muted-foreground">
                      {formatBytes(file.fileSize)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </Container>
  );
}
