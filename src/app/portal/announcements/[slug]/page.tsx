import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Paperclip } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { formatDate, humanizeEnum, formatBytes } from "@/lib/utils";

export const metadata: Metadata = { title: "Announcement" };
export const dynamic = "force-dynamic";

export default async function PortalAnnouncementPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireAuth();
  const { slug } = await params;
  const agencyId = user.agencyId!;

  const announcement = await prisma.announcement.findFirst({
    where: {
      slug,
      deletedAt: null,
      publishedAt: { not: null, lte: new Date() },
      OR: [
        { audienceScope: "ALL_MEMBERS" },
        { audienceScope: "SPECIFIC_AGENCIES", targets: { some: { agencyId } } },
      ],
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

  if (!announcement) notFound();

  // Opening the notice is the read receipt. Idempotent via the unique index.
  await prisma.announcementRead
    .create({ data: { announcementId: announcement.id, userId: user.id } })
    .catch(() => undefined);

  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href="/portal/announcements"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All announcements
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={announcement.priority} />
        <Badge variant="outline">{humanizeEnum(announcement.category)}</Badge>
      </div>

      <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight">
        {announcement.title}
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        Published {formatDate(announcement.publishedAt)}
        {announcement.author && ` · ${announcement.author.name}`}
      </p>

      {announcement.summary && (
        <p className="mt-5 border-l-2 border-brand-300 pl-4 leading-relaxed text-muted-foreground dark:border-brand-700">
          {announcement.summary}
        </p>
      )}

      <div className="mt-7">
        <PolicyContent content={announcement.content} />
      </div>

      {announcement.attachments.length > 0 && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <Paperclip className="size-4" aria-hidden="true" />
            Attachments
          </h2>

          <ul className="mt-3 space-y-2">
            {announcement.attachments.map((file) => (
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
