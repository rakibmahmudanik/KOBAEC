import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Eye, Download } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { getVisaArticle } from "@/actions/visa";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PolicyContent } from "@/components/shared/policy-content";
import { VisaArticleForm } from "@/app/admin/visa/article-form";
import { ArchiveArticleButton } from "@/app/admin/visa/[slug]/archive-button";
import { formatDate, formatDateTime, formatBytes, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Visa article" };
export const dynamic = "force-dynamic";

export default async function AdminVisaArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requirePermission("visa.view");
  const { slug } = await params;

  const article = await getVisaArticle(slug, true);
  if (!article) notFound();

  const canManage = user.permissions.has("visa.manage");

  return (
    <>
      <Link
        href="/admin/visa"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Visa knowledge centre
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {article.isPublished ? (
          <Badge variant="success">Published</Badge>
        ) : (
          <Badge variant="neutral">Draft</Badge>
        )}
        {article.isPinned && <Badge variant="secondary">Pinned</Badge>}
        <Badge variant="outline">{humanizeEnum(article.category)}</Badge>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Eye className="size-3.5" aria-hidden="true" />
          {article.viewCount} views
        </span>
      </div>

      <PageHeader
        title={article.title}
        description={`${article.author ? `${article.author.name} · ` : ""}last updated ${formatDateTime(article.updatedAt)}`}
        actions={
          <>
            {article.isPublished && (
              <Button asChild variant="outline">
                <Link href={`/portal/visa/${article.slug}`} target="_blank">
                  <ExternalLink className="size-4" />
                  Member view
                </Link>
              </Button>
            )}
            {canManage && (
              <ArchiveArticleButton articleId={article.id} title={article.title} />
            )}
          </>
        }
      />

      <Tabs defaultValue="preview">
        <TabsList>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          {canManage && <TabsTrigger value="edit">Edit</TabsTrigger>}
          <TabsTrigger value="attachments">
            Documents ({article.attachments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="preview">
          <Card>
            <CardContent className="p-6">
              {article.summary && (
                <p className="mb-6 border-l-2 border-brand-300 pl-4 leading-relaxed text-muted-foreground dark:border-brand-700">
                  {article.summary}
                </p>
              )}
              <PolicyContent content={article.content} />

              {article.publishedAt && (
                <p className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground">
                  Published {formatDate(article.publishedAt)}
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {canManage && (
          <TabsContent value="edit">
            <VisaArticleForm
              article={{
                id: article.id,
                title: article.title,
                category: article.category,
                summary: article.summary,
                content: article.content,
                isPinned: article.isPinned,
                isPublished: article.isPublished,
              }}
            />
          </TabsContent>
        )}

        <TabsContent value="attachments">
          <Card>
            <CardHeader>
              <CardTitle>Source documents</CardTitle>
              <p className="text-sm text-muted-foreground">
                Attach new source documents from the Edit tab.
              </p>
            </CardHeader>
            <CardContent>
              {article.attachments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No source documents attached.
                </p>
              ) : (
                <ul className="space-y-2">
                  {article.attachments.map((file) => (
                    <li key={file.id}>
                      <a
                        href={`/api/files/${file.fileKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-accent"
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
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
