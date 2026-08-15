import type { Metadata } from "next";
import { FolderOpen, Download } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DocumentUploader,
  DocumentActions,
} from "@/app/admin/documents/document-manager";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { formatDate, formatBytes, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Document library" };
export const dynamic = "force-dynamic";

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; scope?: string }>;
}) {
  const user = await requirePermission("documents.view");
  const params = await searchParams;

  const where: Prisma.LibraryDocumentWhereInput = {
    deletedAt: null,
    ...(params.category
      ? { category: params.category as Prisma.EnumLibraryCategoryFilter["equals"] }
      : {}),
    ...(params.scope
      ? { audienceScope: params.scope as Prisma.EnumAudienceScopeFilter["equals"] }
      : {}),
    ...(params.q ? { title: { contains: params.q, mode: "insensitive" } } : {}),
  };

  const canUpload = user.permissions.has("documents.upload");

  const documents = await prisma.libraryDocument.findMany({
    where,
    orderBy: [{ category: "asc" }, { title: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      fileKey: true,
      fileName: true,
      fileSize: true,
      version: true,
      audienceScope: true,
      isPublic: true,
      downloadCount: true,
      createdAt: true,
      uploadedBy: { select: { name: true } },
    },
  });

  // Offered as "replaces…" targets on upload. Only the head of each version
  // chain is a sensible thing to supersede, so anything already superseded is
  // excluded.
  const supersedeOptions = canUpload
    ? await prisma.libraryDocument.findMany({
        where: { deletedAt: null, nextVersion: null },
        orderBy: { title: "asc" },
        select: { id: true, title: true, version: true },
        take: 100,
      })
    : [];

  return (
    <>
      <PageHeader
        title="Document library"
        description="Forms, templates, agreements and official documents distributed to member agencies."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Documents" }]}
      />

      {canUpload && <DocumentUploader supersedeOptions={supersedeOptions} />}

      <FilterBar>
        <SearchInput placeholder="Search documents…" className="w-full sm:max-w-sm" />
        <FilterSelect
          paramName="category"
          label="Category"
          allLabel="All categories"
          options={[
            { value: "KOBAEC_POLICIES", label: "KOBAEC policies" },
            { value: "MEMBERSHIP_DOCUMENTS", label: "Membership documents" },
            { value: "AGREEMENTS", label: "Agreements" },
            { value: "STUDENT_TEMPLATES", label: "Student templates" },
            { value: "UNIVERSITY_DOCUMENTS", label: "University documents" },
            { value: "MEETING_MINUTES", label: "Meeting minutes" },
            { value: "OFFICIAL_LETTERS", label: "Official letters" },
            { value: "COMPLAINT_FORMS", label: "Complaint forms" },
            { value: "ORGANIZATION_FORMS", label: "Organisation forms" },
          ]}
        />
        <FilterSelect
          paramName="scope"
          label="Audience"
          allLabel="All audiences"
          options={[
            { value: "ALL_MEMBERS", label: "All members" },
            { value: "EXECUTIVE_ONLY", label: "Executive only" },
            { value: "ADMINS_ONLY", label: "Admins only" },
          ]}
        />
      </FilterBar>

      {documents.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No documents in the library"
          description="Documents added here become available to member agencies according to their audience scope."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {documents.map((doc) => (
            <Card key={doc.id}>
              <CardContent className="flex flex-wrap items-start gap-3 p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <FolderOpen className="size-4" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug">{doc.title}</p>
                  {doc.description && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {doc.description}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">{humanizeEnum(doc.category)}</Badge>
                    <Badge variant="neutral">v{doc.version}</Badge>
                    {doc.isPublic ? (
                      <Badge variant="info">Public</Badge>
                    ) : (
                      <Badge variant="secondary">{humanizeEnum(doc.audienceScope)}</Badge>
                    )}
                  </div>

                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {formatBytes(doc.fileSize)} · {doc.downloadCount} downloads ·{" "}
                    {formatDate(doc.createdAt, { month: "short", year: "numeric" })}
                    {doc.uploadedBy && ` · ${doc.uploadedBy.name}`}
                  </p>
                </div>

                <a
                  href={`/api/files/${doc.fileKey}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Download ${doc.title}`}
                  className="shrink-0 rounded-md border border-border p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <Download className="size-4" />
                </a>

                {canUpload && (
                  <DocumentActions
                    document={{
                      id: doc.id,
                      title: doc.title,
                      description: doc.description,
                      audienceScope: doc.audienceScope,
                      isPublic: doc.isPublic,
                    }}
                    canDelete={user.permissions.has("documents.delete")}
                  />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
