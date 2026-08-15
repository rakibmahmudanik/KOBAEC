import type { Metadata } from "next";
import Link from "next/link";
import { Building2, FileText, ExternalLink } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { REQUIRED_DOCUMENT_TYPES } from "@/lib/good-standing";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { AgencyProfileForm } from "@/app/portal/agency/profile-form";
import { formatDate, humanizeEnum, formatBytes, maskIdentifier } from "@/lib/utils";

export const metadata: Metadata = { title: "Agency profile" };
export const dynamic = "force-dynamic";

export default async function AgencyProfilePage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;
  const canEdit = user.permissions.has("agency.profile.edit");

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: {
      documents: { where: { deletedAt: null }, orderBy: { type: "asc" } },
    },
  });

  if (!agency) return null;

  const byType = new Map(agency.documents.map((d) => [d.type, d]));

  return (
    <>
      <PageHeader
        title="Agency profile"
        description="The information KOBAEC holds about your agency, and what appears in the public directory."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Agency profile" }]}
        actions={
          agency.isPubliclyListed ? (
            <Button asChild variant="outline">
              <Link href={`/members/${agency.slug}`} target="_blank">
                <ExternalLink className="size-4" />
                View public profile
              </Link>
            </Button>
          ) : undefined
        }
      />

      {!canEdit && (
        <Alert variant="info" className="mb-6">
          Only the agency owner account can change these details. Staff accounts have
          read-only access to the profile.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {canEdit ? (
            <AgencyProfileForm
              agency={{
                name: agency.name,
                officeAddress: agency.officeAddress,
                city: agency.city,
                district: agency.district,
                postalCode: agency.postalCode,
                phone: agency.phone,
                email: agency.email,
                website: agency.website,
                facebookUrl: agency.facebookUrl,
                linkedinUrl: agency.linkedinUrl,
                publicBio: agency.publicBio,
                isPubliclyListed: agency.isPubliclyListed,
              }}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
                  Agency details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Detail label="Trading name" value={agency.name} />
                  <Detail label="Legal name" value={agency.legalName} />
                  <Detail label="Office address" value={agency.officeAddress} className="sm:col-span-2" />
                  <Detail label="City" value={agency.city} />
                  <Detail label="Phone" value={agency.phone} />
                  <Detail label="Email" value={agency.email} />
                  <Detail label="Website" value={agency.website} />
                </dl>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {/* Registration details are set by KOBAEC, not the member. */}
          <Card>
            <CardHeader>
              <CardTitle>Registration</CardTitle>
            </CardHeader>
            <CardContent>
              <Alert variant="info" className="mb-4">
                These are recorded from your application. Contact the secretariat to
                correct them.
              </Alert>

              <dl className="space-y-3 text-sm">
                <Detail label="Membership ID" value={agency.membershipId} mono />
                <Detail label="Legal name" value={agency.legalName} />
                <Detail label="Trade licence" value={agency.tradeLicenseNo} mono />
                <Detail label="TIN" value={agency.tinNumber} mono />
                <Detail label="Company registration" value={agency.companyRegNo} mono />
                <Detail label="Year established" value={agency.yearEstablished?.toString()} />
                <Detail label="Owner" value={agency.ownerName} />
                <Detail label="Owner NID" value={maskIdentifier(agency.ownerNid)} mono />
                <Detail
                  label="Member since"
                  value={formatDate(agency.memberSince, { month: "long", year: "numeric" })}
                />
              </dl>
            </CardContent>
          </Card>

          {/* Required documents */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
                Documents
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5">
                {REQUIRED_DOCUMENT_TYPES.map((type) => {
                  const doc = byType.get(type);
                  return (
                    <li key={type} className="rounded-lg border border-border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 text-sm font-medium">
                          {humanizeEnum(type)}
                        </span>
                        <StatusBadge status={doc?.status ?? "PENDING_REVIEW"} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {doc
                          ? `${doc.fileName} · ${formatBytes(doc.fileSize)}${
                              doc.expiryDate ? ` · expires ${formatDate(doc.expiryDate)}` : ""
                            }`
                          : "Not uploaded — required for good standing"}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <p className="mt-4 text-xs text-muted-foreground">
                To replace an expiring document, email it to the secretariat quoting your
                membership ID. Document upload from the portal arrives with the renewal
                module in phase 2.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Detail({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm ${mono ? "font-mono" : ""}`}>
        {value || <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}
