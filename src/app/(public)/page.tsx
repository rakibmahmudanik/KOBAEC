import Link from "next/link";
import { unstable_cache } from "next/cache";
import {
  ShieldCheck,
  ScrollText,
  Scale,
  Building2,
  GraduationCap,
  FileCheck2,
  Gavel,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { AgencyCard, ButtonLink, CardGrid, ProfileCard } from "@/components/ds";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, getStatusPresentation } from "@/components/shared/status-badge";
import { SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { isPublicImageUrl } from "@/lib/public-media";
import { getOrgProfile } from "@/lib/settings";
import { JsonLd, organizationSchema } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "KOBAEC — Korea Bangladesh Education Council",
  description:
    "Association of verified Bangladeshi education consultancy agencies working on Korean university admissions and visa processing. Confirm live membership and standards.",
  path: "/",
});

// Homepage figures change when membership changes, not per request.
export const revalidate = 300;

const getHomePageData = unstable_cache(
  async () => {
    const [
      org,
      totalMembers,
      activeMembers,
      cities,
      latestMembers,
      latestNews,
      publicPolicies,
      executives,
    ] = await Promise.all([
      getOrgProfile(),
      prisma.agency.count({ where: { deletedAt: null, membershipId: { not: null } } }),
      prisma.agency.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      prisma.agency.findMany({
        where: { deletedAt: null, status: "ACTIVE" },
        select: { city: true },
        distinct: ["city"],
      }),
      prisma.agency.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          isPubliclyListed: true,
        },
        orderBy: { memberSince: "desc" },
        take: 6,
        select: {
          id: true,
          slug: true,
          name: true,
          city: true,
          membershipId: true,
          status: true,
          standingStatus: true,
          memberSince: true,
          logoUrl: true,
        },
      }),
      prisma.announcement.findMany({
        where: {
          deletedAt: null,
          isPublic: true,
          publishedAt: { not: null, lte: new Date() },
        },
        orderBy: { publishedAt: "desc" },
        take: 3,
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          category: true,
          priority: true,
          publishedAt: true,
        },
      }),
      prisma.policy.findMany({
        where: {
          deletedAt: null,
          isPublic: true,
          versions: { some: { status: "PUBLISHED" } },
        },
        orderBy: { displayOrder: "asc" },
        take: 6,
        select: {
          id: true,
          slug: true,
          title: true,
          category: true,
          summary: true,
        },
      }),
      prisma.executivePosition.findMany({
        where: { isActive: true, deletedAt: null },
        orderBy: { displayOrder: "asc" },
        take: 4,
        select: {
          id: true,
          position: true,
          title: true,
          photoUrl: true,
          user: { select: { name: true } },
        },
      }),
    ]);

    return {
      org,
      totalMembers,
      activeMembers,
      citiesCount: cities.length,
      latestMembers,
      latestNews,
      publicPolicies,
      executives,
    };
  },
  ["home-page-data"],
  {
    revalidate: 300,
    tags: ["settings", "members", "announcements", "policies", "executive"],
  },
);

export default async function HomePage() {
  const {
    org,
    totalMembers,
    activeMembers,
    citiesCount,
    latestMembers,
    latestNews,
    publicPolicies,
    executives,
  } = await getHomePageData();

  const heroStats = [
    { label: "Member agencies", value: totalMembers },
    { label: "Active members", value: activeMembers },
    { label: "Cities covered", value: citiesCount },
    { label: "Published policies", value: publicPolicies.length },
  ].filter((stat) => stat.value > 0);

  return (
    <>
      <JsonLd data={organizationSchema(org.email, "/kobaec-logo.png")} />
      {/* ── Hero ───────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border bg-brand-900 text-white">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="max-w-4xl">
            <Badge variant="outline" className="border-white/25 bg-white/10 text-white">
              <ShieldCheck className="size-3" aria-hidden="true" />
              Association of verified education consultancies
            </Badge>

            <h1 className="mt-5 text-3xl font-bold leading-[1.15] tracking-tight sm:text-4xl lg:text-5xl">
              Building trust, ethics and professional standards in Bangladesh–Korea
              education consultancy
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-brand-100 sm:text-lg">
              KOBAEC brings Bangladeshi consultancy agencies working on Korean
              university admission and visa processing under one set of published
              standards — with verified membership, enforced policies and a formal
              complaints process students and universities can rely on.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink
                href="/members"
                variant="primary"
                size="lg"
                className="bg-white text-brand-900 hover:bg-brand-50"
              >
                <Building2 className="size-4" aria-hidden="true" />
                View KOBAEC members
              </ButtonLink>
              <ButtonLink
                href="/verify"
                variant="secondary"
                size="lg"
                className="border-white/30 bg-transparent text-white shadow-none hover:bg-white/10"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                Verify an agency
              </ButtonLink>
              <ButtonLink
                href="/apply"
                variant="ghost"
                size="lg"
                icon="arrow"
                className="text-white hover:bg-white/10"
              >
                Apply for membership
              </ButtonLink>
            </div>
          </div>

          {/* Live association figures (hidden automatically if all are zero) */}
          {heroStats.length > 0 && (
            <dl className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-ds-card border border-white/15 bg-white/10 sm:grid-cols-4">
              {heroStats.map((stat) => (
                <HeroStat key={stat.label} label={stat.label} value={stat.value} />
              ))}
            </dl>
          )}
        </div>
      </section>

      {/* ── Why KOBAEC exists ──────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <SectionHeading
          eyebrow="Why KOBAEC exists"
          title="Study-abroad decisions deserve accountable agencies"
          description="Students and their families commit years of savings on the strength of an agency's word. KOBAEC exists so that word can be checked — and so that agencies who break it face consequences."
        />

        <div className="grid gap-5 md:grid-cols-3">
          <ValueCard
            icon={ScrollText}
            title="Published standards"
            body="Every member agency accepts a written code of conduct, recruitment policy and advertising policy. Each acceptance is recorded against the exact policy version, with a timestamp."
          />
          <ValueCard
            icon={ShieldCheck}
            title="Verifiable membership"
            body="Any student, parent or university can confirm an agency's membership ID, current status and good-standing in seconds — before any money changes hands."
          />
          <ValueCard
            icon={Gavel}
            title="Real consequences"
            body="Complaints follow a formal process: investigation, evidence, hearing, decision. Outcomes range from a notice to suspension or termination of membership, and are permanently recorded."
          />
        </div>
      </section>

      {/* ── Member directory preview ───────────────────────────────────── */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <SectionHeading
            eyebrow="Member agencies"
            title="Verified members of KOBAEC"
            description="Each listing is maintained by the agency and validated by the KOBAEC secretariat. Status shown is current."
          />

          {latestMembers.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="The public directory is not populated yet"
              description="Member agencies appear here once their applications are approved and they opt into public listing."
              action={
                <ButtonLink href="/apply" variant="primary" size="sm">
                  Apply for membership
                </ButtonLink>
              }
            />
          ) : (
            <>
              <CardGrid min="18rem">
                {latestMembers.map((agency) => (
                  <AgencyCard
                    key={agency.id}
                    name={agency.name}
                    city={agency.city}
                    membershipId={agency.membershipId ?? "—"}
                    href={`/members/${agency.slug}`}
                    status={getStatusPresentation(agency.status)}
                    standing={getStatusPresentation(agency.standingStatus)}
                    verified={
                      agency.status === "ACTIVE" &&
                      agency.standingStatus === "GOOD_STANDING"
                    }
                    logoSrc={
                      isPublicImageUrl(agency.logoUrl) ? agency.logoUrl : undefined
                    }
                  />
                ))}
              </CardGrid>

              <div className="mt-8 text-center">
                <ButtonLink href="/members" variant="secondary" icon="arrow">
                  Browse the full directory
                </ButtonLink>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ── News + policies ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <div className="mb-5 flex items-end justify-between">
              <h2 className="text-xl font-semibold tracking-tight">Latest news & notices</h2>
              <Link
                href="/news"
                className="text-sm font-medium text-primary hover:underline"
              >
                All news
              </Link>
            </div>

            {latestNews.length === 0 ? (
              <EmptyState title="No public notices yet" compact />
            ) : (
              <ul className="space-y-3">
                {latestNews.map((item) => (
                  <li key={item.id}>
                    <Link href={`/news/${item.slug}`} className="group block">
                      <Card className="transition-shadow group-hover:shadow-ds-lift">
                        <CardContent className="p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={item.priority} />
                            <Badge variant="outline">{humanizeEnum(item.category)}</Badge>
                            <span className="ml-auto text-xs text-muted-foreground">
                              {formatDate(item.publishedAt)}
                            </span>
                          </div>
                          <p className="mt-2 font-medium leading-snug group-hover:text-primary">
                            {item.title}
                          </p>
                          {item.summary && (
                            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                              {item.summary}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="mb-5 flex items-end justify-between">
              <h2 className="text-xl font-semibold tracking-tight">Core policies</h2>
              <Link
                href="/policies"
                className="text-sm font-medium text-primary hover:underline"
              >
                All policies
              </Link>
            </div>

            {publicPolicies.length === 0 ? (
              <EmptyState title="No published policies yet" compact />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {publicPolicies.map((policy) => (
                  <li key={policy.id}>
                    <Link href={`/policies/${policy.slug}`} className="group block h-full">
                      <Card className="h-full transition-shadow group-hover:shadow-ds-lift">
                        <CardContent className="p-4">
                          <Scale
                            className="mb-2 size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-medium leading-snug group-hover:text-primary">
                            {policy.title}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {humanizeEnum(policy.category)}
                          </p>
                        </CardContent>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ── Executive committee ────────────────────────────────────────── */}
      {executives.length > 0 && (
        <section className="border-y border-border bg-muted/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Leadership"
              title="Executive committee"
              description="The elected committee responsible for policy, membership decisions and disciplinary matters."
            />

            <CardGrid min="15rem">
              {executives.map((exec) => (
                <ProfileCard
                  key={exec.id}
                  headingLevel="h3"
                  name={exec.user.name}
                  description={exec.title ?? humanizeEnum(exec.position)}
                  image={
                    isPublicImageUrl(exec.photoUrl)
                      ? { src: exec.photoUrl, alt: exec.user.name }
                      : undefined
                  }
                  verified
                  verifiedLabel="Current executive committee member"
                  action={{
                    href: `/executive-committee#${exec.id}`,
                    label: "Profile",
                  }}
                />
              ))}
            </CardGrid>

            <div className="mt-8 text-center">
              <ButtonLink href="/executive-committee" variant="secondary" size="sm">
                Meet the full committee
              </ButtonLink>
            </div>
          </div>
        </section>
      )}

      {/* ── Membership CTA ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift">
          <div className="grid overflow-hidden rounded-ds-photo bg-muted lg:grid-cols-5">
            <div className="p-8 lg:col-span-3 lg:p-10">
              <h2 className="text-2xl font-semibold tracking-tight">
                Apply for KOBAEC membership
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Membership is open to registered Bangladeshi education consultancy
                agencies working on Korean admissions and visa processing. Applications
                are reviewed against documentation, business standing and conduct
                history before approval.
              </p>

              <ol className="mt-6 space-y-3">
                <ApplyStep
                  n={1}
                  icon={FileCheck2}
                  title="Submit the application"
                  body="Company details, owner information and supporting documents — trade licence, TIN, company registration and owner identification."
                />
                <ApplyStep
                  n={2}
                  icon={GraduationCap}
                  title="Review and interview"
                  body="The secretariat verifies documents. Applicants may be asked for clarification or invited to an interview with the executive committee."
                />
                <ApplyStep
                  n={3}
                  icon={ShieldCheck}
                  title="Approval and onboarding"
                  body="On approval you receive a membership ID, a public directory listing, a downloadable certificate and access to the member portal."
                />
              </ol>

              <div className="mt-7 flex flex-wrap gap-3">
                <ButtonLink href="/apply" variant="primary" icon="arrow">
                  Start an application
                </ButtonLink>
                <ButtonLink href="/policies" variant="pill">
                  Read the standards first
                </ButtonLink>
              </div>
            </div>

            <div className="hidden bg-brand-900 p-10 text-brand-50 lg:col-span-2 lg:block">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">
                What membership provides
              </p>
              <ul className="mt-4 space-y-3 text-sm">
                {[
                  "Public verification page students and universities can check",
                  "Listing in the official KOBAEC member directory",
                  "Digital membership certificate with QR verification",
                  "Access to the member portal, policies and document library",
                  "Participation in meetings, voting and association decisions",
                  "Recourse through the formal complaints process",
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0 text-brand-300"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-brand-900 p-5">
      <dt className="text-xs uppercase tracking-wide text-brand-300">{label}</dt>
      <dd className="mt-1 text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function ValueCard({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ElementType;
  title: string;
  body: string;
}) {
  return (
    <div className="flex h-full flex-col rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift">
      <div className="flex-1 rounded-ds-photo bg-muted p-6">
        <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-ds-card">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

function ApplyStep({
  n,
  icon: Icon,
  title,
  body,
}: {
  n: number;
  icon: React.ElementType;
  title: string;
  body: string;
}) {
  return (
    <li className="flex gap-3.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-card text-sm font-semibold text-primary shadow-ds-card">
        {n}
      </span>
      <div>
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
          {title}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
      </div>
    </li>
  );
}
