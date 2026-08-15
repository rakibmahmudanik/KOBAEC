import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, ExternalLink } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PolicyContent } from "@/components/shared/policy-content";
import { formatDate, formatDateTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Announcement" };
export const dynamic = "force-dynamic";

export default async function AdminAnnouncementPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requirePermission("announcements.view");
  const { slug } = await params;

  const announcement = await prisma.announcement.findFirst({
    where: { slug, deletedAt: null },
    include: {
      author: { select: { name: true } },
      reads: {
        orderBy: { readAt: "desc" },
        take: 100,
        include: {
          user: {
            select: { name: true, email: true, agency: { select: { name: true } } },
          },
        },
      },
      targets: { include: { agency: { select: { id: true, name: true } } } },
    },
  });

  if (!announcement) notFound();

  const isDraft = !announcement.publishedAt;

  return (
    <>
      <Link
        href="/admin/announcements"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All announcements
      </Link>

      <PageHeader
        title={announcement.title}
        description={announcement.summary ?? undefined}
        actions={
          announcement.isPublic && !isDraft ? (
            <Button asChild variant="outline">
              <Link href={`/news/${announcement.slug}`} target="_blank">
                <ExternalLink className="size-4" />
                Public page
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        {isDraft ? <Badge variant="neutral">Draft</Badge> : <Badge variant="success">Published</Badge>}
        <StatusBadge status={announcement.priority} />
        <Badge variant="outline">{humanizeEnum(announcement.category)}</Badge>
        <Badge variant="secondary">{humanizeEnum(announcement.audienceScope)}</Badge>
        {announcement.isPublic && <Badge variant="info">Public</Badge>}
        <span className="text-sm text-muted-foreground">
          {isDraft
            ? "Not yet published"
            : `Published ${formatDate(announcement.publishedAt)}`}{" "}
          · {announcement.author?.name ?? "System"}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <PolicyContent content={announcement.content} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="size-4 text-muted-foreground" aria-hidden="true" />
              Read receipts ({announcement.reads.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {announcement.reads.length === 0 ? (
              <EmptyState
                title={isDraft ? "Not published yet" : "No reads recorded"}
                description={
                  isDraft
                    ? "Read receipts start once the notice is published."
                    : "A receipt is recorded when a member opens the notice."
                }
                compact
              />
            ) : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {announcement.reads.map((read) => (
                  <li key={read.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium">{read.user.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {read.user.agency?.name ?? read.user.email} ·{" "}
                      {formatDateTime(read.readAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {announcement.targets.length > 0 && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Targeted agencies ({announcement.targets.length})
                </p>
                <ul className="mt-2 space-y-1">
                  {announcement.targets.map((target) => (
                    <li key={target.id}>
                      <Link
                        href={`/admin/members/${target.agency.id}`}
                        className="text-sm hover:text-primary hover:underline"
                      >
                        {target.agency.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
