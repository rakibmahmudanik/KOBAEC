import type { Metadata } from "next";
import { FolderOpen, Download } from "lucide-react";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchInput, FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { formatDate, formatBytes, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Document library" };
export const dynamic = "force-dynamic";

export default async function PortalDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  await requireAuth();
  const params = await searchParams;

  // Members see documents scoped to all members plus anything public.
  // Executive- and admin-only material is filtered out at the query, not the UI.
  const where: Prisma.LibraryDocumentWhereInput = {
    deletedAt: null,
    OR: [{ isPublic: true }, { audienceScope: "ALL_MEMBERS" }],
    ...(params.category
      ? { category: params.category as Prisma.EnumLibraryCategoryFilter["equals"] }
      : {}),
    ...(params.q
      ? {
          title: { contains: params.q, mode: "insensitive" },
        }
      : {}),
  };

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
      createdAt: true,
    },
  });

  // Group by category so the library reads as a filing cabinet, not a list.
  const grouped = documents.reduce<Record<string, typeof documents>>((acc, doc) => {
    (acc[doc.category] ??= []).push(doc);
    return acc;
  }, {});

  return (
    <>
      <PageHeader
        title="Document library"
        description="Official KOBAEC forms, templates, agreements and reference documents available to member agencies."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Documents" }]}
      />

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
      </FilterBar>

      {documents.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No documents available"
          description="Documents uploaded by KOBAEC for member agencies appear here."
        />
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([category, docs]) => (
            <section key={category}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {humanizeEnum(category)} ({docs.length})
              </h2>

              <div className="grid gap-3 md:grid-cols-2">
                {docs.map((doc) => (
                  <Card key={doc.id}>
                    <CardContent className="flex items-start gap-3 p-4">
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
                        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="neutral">v{doc.version}</Badge>
                          <span>{formatBytes(doc.fileSize)}</span>
                          <span>· {formatDate(doc.createdAt, { month: "short", year: "numeric" })}</span>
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
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
