import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Lock, GraduationCap } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { getUniversityForAdmin } from "@/actions/universities";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { UniversityForm } from "@/app/admin/universities/university-form";
import { ProgramManager } from "@/app/admin/universities/[slug]/program-manager";
import { UniversityDocuments } from "@/app/admin/universities/[slug]/university-documents";
import { formatBytes, humanizeEnum } from "@/lib/utils";
import { LEVEL_LABEL } from "@/components/shared/university-card";

export const metadata: Metadata = { title: "University" };
export const dynamic = "force-dynamic";

export default async function AdminUniversityPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requirePermission("universities.view");
  const { slug } = await params;

  const university = await getUniversityForAdmin(slug);
  if (!university) notFound();

  const canManage = user.permissions.has("universities.manage");
  const canSeeNotes = user.permissions.has("universities.notes.view");

  return (
    <>
      <Link
        href="/admin/universities"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        University database
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge
          variant={
            university.partnerStatus === "OFFICIAL_PARTNER"
              ? "success"
              : university.partnerStatus === "BLACKLISTED"
                ? "danger"
                : "neutral"
          }
        >
          {humanizeEnum(university.partnerStatus)}
        </Badge>
        <span className="text-sm text-muted-foreground">{university.city}</span>
      </div>

      <PageHeader
        title={university.name}
        description={university.koreanName ?? undefined}
        actions={
          <Button asChild variant="outline">
            <Link href={`/portal/universities/${university.slug}`} target="_blank">
              <ExternalLink className="size-4" />
              Member view
            </Link>
          </Button>
        }
      />

      {university.partnerStatus === "BLACKLISTED" && (
        <Alert variant="destructive" className="mb-6" title="Blacklisted">
          Members see a prominent warning on this record and are told to contact the
          secretariat before placing a student.
        </Alert>
      )}

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="programs">
            Programmes ({university.programs.length})
          </TabsTrigger>
          <TabsTrigger value="documents">
            Documents ({university.attachments.length})
          </TabsTrigger>
          {canSeeNotes && <TabsTrigger value="notes">Internal notes</TabsTrigger>}
        </TabsList>

        <TabsContent value="details">
          {canManage ? (
            <UniversityForm university={university} />
          ) : (
            <Card>
              <CardContent className="p-6">
                <Alert variant="info">
                  You have read access to the university database. Editing requires the
                  universities.manage permission.
                </Alert>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="programs">
          {canManage ? (
            <ProgramManager
              universityId={university.id}
              programs={university.programs.map((p) => ({
                id: p.id,
                name: p.name,
                level: p.level,
                durationMonths: p.durationMonths,
                tuitionPerYear: p.tuitionPerYear?.toString() ?? null,
                currency: p.currency,
                language: p.language,
                requirements: p.requirements,
                isActive: p.isActive,
              }))}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="size-4 text-muted-foreground" aria-hidden="true" />
                  Programmes
                </CardTitle>
              </CardHeader>
              <CardContent>
                {university.programs.length === 0 ? (
                  <EmptyState title="No programmes recorded" compact />
                ) : (
                  <ul className="divide-y divide-border">
                    {university.programs.map((program) => (
                      <li key={program.id} className="flex items-center gap-3 py-2.5">
                        <Badge variant="secondary">
                          {LEVEL_LABEL[program.level] ?? program.level}
                        </Badge>
                        <span className="min-w-0 flex-1">{program.name}</span>
                        {!program.isActive && <Badge variant="neutral">Retired</Badge>}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="documents">
          <UniversityDocuments
            universityId={university.id}
            canManage={canManage}
            documents={university.attachments.map((file) => ({
              id: file.id,
              fileKey: file.fileKey,
              fileName: file.fileName,
              size: formatBytes(file.fileSize),
              caption: file.caption,
            }))}
          />
        </TabsContent>

        {canSeeNotes && (
          <TabsContent value="notes">
            <Card className="border-amber-200 dark:border-amber-900">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
                  Internal notes
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Never shown to member agencies. Excluded from the member query rather
                  than hidden in the interface.
                </p>
              </CardHeader>
              <CardContent>
                {university.internalNotes ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">
                    {university.internalNotes}
                  </p>
                ) : (
                  <EmptyState
                    title="No internal notes"
                    description="Record responsiveness, admission reliability and any known issues on the Details tab."
                    compact
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}
