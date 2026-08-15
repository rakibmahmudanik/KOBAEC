import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  GraduationCap,
  MapPin,
  Globe,
  Mail,
  Phone,
  User,
  Download,
  Calendar,
} from "lucide-react";

import { requireAuth } from "@/lib/session";
import { getUniversityForMember } from "@/actions/universities";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { PolicyContent } from "@/components/shared/policy-content";
import { LEVEL_LABEL } from "@/components/shared/university-card";
import { formatBytes, formatCurrency, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "University" };
export const dynamic = "force-dynamic";

export default async function PortalUniversityPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAuth();
  const { slug } = await params;

  const university = await getUniversityForMember(slug);
  if (!university) notFound();

  const isBlacklisted = university.partnerStatus === "BLACKLISTED";

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/portal/universities"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All universities
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge
          variant={
            university.partnerStatus === "OFFICIAL_PARTNER"
              ? "success"
              : isBlacklisted
                ? "danger"
                : "neutral"
          }
        >
          {humanizeEnum(university.partnerStatus)}
        </Badge>
        <span className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-3.5" aria-hidden="true" />
          {university.city}
        </span>
      </div>

      <PageHeader
        title={university.name}
        description={university.koreanName ?? undefined}
      />

      {isBlacklisted && (
        <Alert variant="destructive" className="mb-6" title="This institution is blacklisted">
          KOBAEC has recorded serious concerns about this institution. Placing a student
          here may itself breach the Code of Conduct. Contact the secretariat before taking
          any application further.
        </Alert>
      )}

      {university.description && (
        <Card className="mb-6">
          <CardContent className="p-6">
            <PolicyContent content={university.description} />
          </CardContent>
        </Card>
      )}

      {/* ── Entry requirements at a glance ─────────────────────────────── */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Entry requirements</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Visa type" value={university.visaType} />
            <Detail label="IELTS" value={university.ieltsRequirement} />
            <Detail label="TOPIK" value={university.topikRequirement} />
            <Detail label="Study gap" value={university.studyGapPolicy} />
            <Detail label="Tuition" value={university.tuitionRange} />
            <Detail label="Application deadline" value={university.applicationDeadline} />
          </dl>

          {university.intakeMonths.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
                <Calendar className="size-3.5" aria-hidden="true" />
                Intakes
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {university.intakeMonths.map((month) => (
                  <li key={month}>
                    <Badge variant="outline">{month}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {university.requirements && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Additional requirements
              </p>
              <div className="mt-2">
                <PolicyContent content={university.requirements} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Programmes ─────────────────────────────────────────────────── */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="size-4 text-muted-foreground" aria-hidden="true" />
            Programmes ({university.programs.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {university.programs.length === 0 ? (
            <EmptyState
              title="No programmes recorded"
              description="Programme detail has not yet been added for this institution."
              compact
            />
          ) : (
            <ul className="divide-y divide-border">
              {university.programs.map((program) => (
                <li key={program.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {LEVEL_LABEL[program.level] ?? program.level}
                    </Badge>
                    <span className="font-medium">{program.name}</span>
                    {program.language && (
                      <Badge variant="outline">{program.language}</Badge>
                    )}
                  </div>

                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {program.durationMonths && (
                      <span>{program.durationMonths} months</span>
                    )}
                    {program.tuitionPerYear && (
                      <span>
                        {formatCurrency(
                          program.tuitionPerYear.toString(),
                          program.currency,
                        )}{" "}
                        per year
                      </span>
                    )}
                  </p>

                  {program.requirements && (
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {program.requirements}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* ── Application procedure ──────────────────────────────────────── */}
      {(university.applicationInstructions || university.requiredDocuments) && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Applying</CardTitle>
          </CardHeader>
          <CardContent>
            {university.requiredDocuments && (
              <>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Required documents
                </p>
                <div className="mt-2">
                  <PolicyContent content={university.requiredDocuments} />
                </div>
              </>
            )}

            {university.applicationInstructions && (
              <>
                <p className="mt-5 border-t border-border pt-4 text-xs uppercase tracking-wide text-muted-foreground">
                  Procedure
                </p>
                <div className="mt-2">
                  <PolicyContent content={university.applicationInstructions} />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {(university.contactPerson ||
          university.contactEmail ||
          university.contactPhone ||
          university.website) && (
          <Card>
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm">
                {university.contactPerson && (
                  <ContactRow icon={User} label="Contact">
                    {university.contactPerson}
                  </ContactRow>
                )}
                {university.contactEmail && (
                  <ContactRow icon={Mail} label="Email">
                    <a
                      href={`mailto:${university.contactEmail}`}
                      className="break-all hover:text-primary"
                    >
                      {university.contactEmail}
                    </a>
                  </ContactRow>
                )}
                {university.contactPhone && (
                  <ContactRow icon={Phone} label="Phone">
                    {university.contactPhone}
                  </ContactRow>
                )}
                {university.website && (
                  <ContactRow icon={Globe} label="Website">
                    <a
                      href={university.website}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="break-all hover:text-primary"
                    >
                      {university.website.replace(/^https?:\/\//, "")}
                    </a>
                  </ContactRow>
                )}
              </ul>

              <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                The University Communication Policy governs how members may contact
                institutions on a student&apos;s behalf.
              </p>
            </CardContent>
          </Card>
        )}

        {university.attachments.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Documents</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {university.attachments.map((file) => (
                  <li key={file.id}>
                    <a
                      href={`/api/files/${file.fileKey}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
                    >
                      <Download
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">
                          {file.caption ?? file.fileName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatBytes(file.fileSize)}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">
        {value || <span className="text-muted-foreground">Not recorded</span>}
      </dd>
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="mt-0.5">{children}</div>
      </div>
    </li>
  );
}
