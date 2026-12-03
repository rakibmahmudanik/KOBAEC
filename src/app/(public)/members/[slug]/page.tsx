import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { humanizeEnum } from "@/lib/utils";
import {
  Container,
  PageHeader,
  Card,
  Facts,
  Notice,
  StatusBadge,
  formatDate,
  buttonClass,
} from "@/components/kit";

export const revalidate = 120;

/** Public projection — only fields an agency has agreed to publish. */
async function getAgency(slug: string) {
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
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const agency = await getAgency(slug);
  if (!agency) return { title: "Agency not found" };

  return {
    title: agency.name,
    description: `${agency.name} — KOBAEC member agency ${agency.membershipId}, based in ${agency.city}. Verify current membership status and contact details.`,
  };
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
    <Container className="py-12 md:py-16">
      <div className="mb-6">
        <Link href="/members" className="text-small text-muted-foreground hover:text-foreground">
          ← Back to directory
        </Link>
      </div>

      {/* Status notices appear before any profile details. */}
      {agency.status === "SUSPENDED" && (
        <div className="mb-6">
          <Notice tone="danger" title="This membership is suspended">
            This agency is currently suspended from KOBAEC and is not authorised to present itself as a member in good standing.
          </Notice>
        </div>
      )}
      {agency.status === "TERMINATED" && (
        <div className="mb-6">
          <Notice tone="danger" title="This membership has been terminated">
            This agency is no longer a KOBAEC member.
          </Notice>
        </div>
      )}
      {agency.status === "EXPIRED" && (
        <div className="mb-6">
          <Notice tone="warning" title="This membership has expired">
            The agency&apos;s membership term has lapsed and renewal is not yet complete.
          </Notice>
        </div>
      )}

      <PageHeader
        title={agency.name}
        description={`${agency.officeAddress}${agency.district ? `, ${agency.district}` : ""}`}
        actions={
          <Link
            href={`/verify?id=${agency.membershipId}`}
            className={buttonClass({ variant: "secondary" })}
          >
            Verify this agency
          </Link>
        }
      />

      {agency.publicBio && (
        <p className="mt-6 max-w-reading text-body text-muted-foreground">{agency.publicBio}</p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-h3 font-semibold">Membership record</h2>
          <Facts
            items={[
              { label: "Membership ID", value: <span className="font-mono">{agency.membershipId}</span> },
              {
                label: "Status",
                value: (
                  <span className="flex flex-wrap gap-2">
                    <StatusBadge status={agency.status} />
                    <StatusBadge status={agency.standingStatus} />
                  </span>
                ),
              },
              ...(membership?.type
                ? [{ label: "Membership type", value: humanizeEnum(membership.type) }]
                : []),
              {
                label: "Member since",
                value: agency.memberSince ? formatDate(agency.memberSince) : "—",
              },
              ...(isActive && membership?.expiryDate
                ? [{ label: "Valid until", value: formatDate(membership.expiryDate) }]
                : []),
              ...(agency.yearEstablished
                ? [{ label: "Established", value: String(agency.yearEstablished) }]
                : []),
            ]}
          />
        </Card>

        <Card>
          <h2 className="mb-4 text-h3 font-semibold">Contact details</h2>
          <Facts
            items={[
              {
                label: "Phone",
                value: (
                  <a href={`tel:${agency.phone}`} className="text-primary underline underline-offset-4">
                    {agency.phone}
                  </a>
                ),
              },
              {
                label: "Email",
                value: (
                  <a href={`mailto:${agency.email}`} className="break-all text-primary underline underline-offset-4">
                    {agency.email}
                  </a>
                ),
              },
              ...(agency.website
                ? [
                    {
                      label: "Website",
                      value: (
                        <a
                          href={agency.website}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="break-all text-primary underline underline-offset-4"
                        >
                          {agency.website.replace(/^https?:\/\//, "")}
                        </a>
                      ),
                    },
                  ]
                : []),
              ...(agency.facebookUrl
                ? [
                    {
                      label: "Facebook",
                      value: (
                        <a
                          href={agency.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="text-primary underline underline-offset-4"
                        >
                          Facebook page
                        </a>
                      ),
                    },
                  ]
                : []),
              ...(agency.servicesOffered.length > 0
                ? [{ label: "Services", value: agency.servicesOffered.join(", ") }]
                : []),
            ]}
          />
        </Card>
      </div>

      <p className="mt-8 max-w-reading text-small text-muted-foreground">
        KOBAEC publishes membership status only. Listing here is not a guarantee of any specific admission or visa outcome.{" "}
        <Link href="/contact?subject=complaint" className="font-medium text-primary underline underline-offset-4">
          Report a concern
        </Link>
        .
      </p>
    </Container>
  );
}
