import Image from "next/image";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Facebook,
  ShieldCheck,
  Calendar,
  ArrowLeft,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { isPublicImageUrl } from "@/lib/public-media";
import { JsonLd, breadcrumbSchema } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate } from "@/lib/utils";

export const revalidate = 120;

/** Public projection — only fields an agency has agreed to publish. */
const getAgency = cache(async (slug: string) => {
  return prisma.agency.findFirst({
    where: { slug, deletedAt: null, isPubliclyListed: true, membershipId: { not: null } },
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      district: true,
      officeAddress: true,
      phone: true,
      email: true,
      website: true,
      facebookUrl: true,
      logoUrl: true,
      publicBio: true,
      servicesOffered: true,
      membershipId: true,
      status: true,
      standingStatus: true,
      memberSince: true,
      yearEstablished: true,
      memberships: {
        where: { deletedAt: null },
        orderBy: { expiryDate: "desc" },
        take: 1,
        select: { type: true, expiryDate: true, status: true },
      },
    },
  });
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const agency = await getAgency(slug);
  if (!agency) {
    return pageMetadata({
      title: "Agency not found",
      description: "Requested member agency profile could not be found.",
      path: `/members/${slug}`,
      noIndex: true,
    });
  }

  return pageMetadata({
    title: agency.name,
    description: `${agency.name} — KOBAEC member agency ${agency.membershipId}, based in ${agency.city}. Verify current membership status and contact details.`,
    path: `/members/${agency.slug}`,
  });
}

export default async function AgencyProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const agency = await getAgency(slug);
  if (!agency) notFound();

  const membership = agency.memberships[0];
  const isActive = agency.status === "ACTIVE";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Members", path: "/members" },
          { name: agency.name, path: `/members/${agency.slug}` },
        ])}
      />
      <Link
        href="/members"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to directory
      </Link>

      {/* Status warnings come before anything else on the page. */}
      {agency.status === "SUSPENDED" && (
        <Alert variant="destructive" className="mb-6" title="This membership is suspended">
          This agency is currently suspended from KOBAEC and is not authorised to present
          itself as a member in good standing.
        </Alert>
      )}
      {agency.status === "EXPIRED" && (
        <Alert variant="warning" className="mb-6" title="This membership has expired">
          The agency&apos;s membership term has lapsed and renewal is not yet complete.
        </Alert>
      )}

      <div className="rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift">
        <div className="rounded-ds-photo bg-muted p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-card text-primary shadow-ds-card">
              {isPublicImageUrl(agency.logoUrl) ? (
                <Image
                  src={agency.logoUrl}
                  alt={`${agency.name} logo`}
                  fill
                  sizes="64px"
                  className="object-contain p-2"
                />
              ) : (
                <Building2 className="size-8" aria-hidden="true" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={agency.status} />
                <StatusBadge status={agency.standingStatus} />
                {membership?.type && (
                  <StatusBadge status={membership.type} showIcon={false} />
                )}
              </div>

              <h1 className="mt-2.5 text-2xl font-semibold tracking-tight">{agency.name}</h1>

              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" />
                {agency.officeAddress}
                {agency.district ? `, ${agency.district}` : ""}
              </p>

              <p className="mt-3 inline-flex rounded-full bg-card px-3 py-1 font-mono text-xs font-medium shadow-ds-card">
                {agency.membershipId}
              </p>
            </div>

            <Button asChild variant="outline" className="shrink-0 rounded-full border-transparent bg-card px-5 shadow-ds-pill">
              <Link href={`/verify?id=${agency.membershipId}`}>
                <ShieldCheck className="size-4" />
                Verify this agency
              </Link>
            </Button>
          </div>

          {agency.publicBio && (
            <p className="mt-6 rounded-ds-card bg-card p-5 text-sm leading-relaxed text-muted-foreground shadow-ds-card">
              {agency.publicBio}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift lg:col-span-2">
          <div className="h-full rounded-ds-photo bg-muted p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Contact
            </h2>

            <dl className="mt-4 grid gap-4 rounded-ds-card bg-card p-5 shadow-ds-card sm:grid-cols-2">
              <ContactRow icon={Phone} label="Phone">
                <a href={`tel:${agency.phone}`} className="hover:text-primary">
                  {agency.phone}
                </a>
              </ContactRow>
              <ContactRow icon={Mail} label="Email">
                <a href={`mailto:${agency.email}`} className="break-all hover:text-primary">
                  {agency.email}
                </a>
              </ContactRow>
              {agency.website && (
                <ContactRow icon={Globe} label="Website">
                  <a
                    href={agency.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="break-all hover:text-primary"
                  >
                    {agency.website.replace(/^https?:\/\//, "")}
                  </a>
                </ContactRow>
              )}
              {agency.facebookUrl && (
                <ContactRow icon={Facebook} label="Facebook">
                  <a
                    href={agency.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="break-all hover:text-primary"
                  >
                    Facebook page
                  </a>
                </ContactRow>
              )}
            </dl>

            {agency.servicesOffered.length > 0 && (
              <>
                <h2 className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Services
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {agency.servicesOffered.map((service) => (
                    <li
                      key={service}
                      className="rounded-full bg-card px-3.5 py-1.5 text-xs font-medium shadow-ds-card"
                    >
                      {service}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>

        <div className="rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift">
          <div className="h-full rounded-ds-photo bg-muted p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Membership
            </h2>

            <dl className="mt-4 space-y-4 rounded-ds-card bg-card p-5 text-sm shadow-ds-card">
              <div>
                <dt className="text-xs text-muted-foreground">Membership ID</dt>
                <dd className="mt-0.5 font-mono font-medium">{agency.membershipId}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={agency.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Good standing</dt>
                <dd className="mt-1">
                  <StatusBadge status={agency.standingStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Member since</dt>
                <dd className="mt-0.5 flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  {agency.memberSince
                    ? formatDate(agency.memberSince, { month: "long", year: "numeric" })
                    : "—"}
                </dd>
              </div>
              {isActive && membership?.expiryDate && (
                <div>
                  <dt className="text-xs text-muted-foreground">Valid until</dt>
                  <dd className="mt-0.5">{formatDate(membership.expiryDate)}</dd>
                </div>
              )}
              {agency.yearEstablished && (
                <div>
                  <dt className="text-xs text-muted-foreground">Agency established</dt>
                  <dd className="mt-0.5">{agency.yearEstablished}</dd>
                </div>
              )}
            </dl>

            <p className="mt-5 px-1 text-xs leading-relaxed text-muted-foreground">
              KOBAEC publishes membership status only. Listing here is not a guarantee of
              any specific admission or visa outcome.{" "}
              <Link href="/contact?subject=complaint" className="font-medium text-primary hover:underline">
                Report a concern
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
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
    <div className="flex gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 text-sm">{children}</dd>
      </div>
    </div>
  );
}
