import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { formatCurrency, humanizeEnum } from "@/lib/utils";
import {
  HomeHero,
  Accountability,
  JoinSteps,
  Section,
  StatusBadge,
  formatDate,
  buttonClass,
} from "@/components/kit";

// Homepage figures change when membership changes, not per request.
export const revalidate = 300;

export default async function HomePage() {
  const [
    activeMembers,
    cities,
    latestMembers,
    latestNews,
    publicPolicies,
    settings,
  ] = await Promise.all([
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
        standingStatus: true,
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
        category: true,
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
      },
    }),
    getSettings([
      "membership.feeAmount",
      "membership.currency",
      "features.minPublicMemberCounter",
    ]),
  ]);

  const fee = formatCurrency(
    settings["membership.feeAmount"] as number,
    settings["membership.currency"] as string,
  );
  const minCounter = Number(settings["features.minPublicMemberCounter"] ?? 10);
  const showCounters = activeMembers >= minCounter;
  const showMembers = latestMembers.length >= 3;
  const showNews = latestNews.length > 0;
  const showPolicies = publicPolicies.length > 0;

  return (
    <>
      <HomeHero />

      <Accountability />

      {showCounters && (
        <Section title="Registry overview">
          <dl className="grid gap-6 border-y py-6 sm:grid-cols-3">
            <div>
              <dt className="text-small text-muted-foreground">Active member agencies</dt>
              <dd className="mt-1 text-h1 font-semibold tabular-nums">{activeMembers}</dd>
            </div>
            {cities.length > 0 && (
              <div>
                <dt className="text-small text-muted-foreground">Cities covered</dt>
                <dd className="mt-1 text-h1 font-semibold tabular-nums">{cities.length}</dd>
              </div>
            )}
            {publicPolicies.length > 0 && (
              <div>
                <dt className="text-small text-muted-foreground">Published policies</dt>
                <dd className="mt-1 text-h1 font-semibold tabular-nums">{publicPolicies.length}</dd>
              </div>
            )}
          </dl>
        </Section>
      )}

      {showMembers && (
        <Section
          title="Listed member agencies"
          action={
            <Link href="/members" className={buttonClass({ variant: "ghost", size: "sm" })}>
              Browse directory
            </Link>
          }
        >
          <ul className="divide-y rounded-card border bg-card">
            {latestMembers.map((agency) => (
              <li key={agency.id}>
                <Link
                  href={`/members/${agency.slug}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors duration-[120ms] hover:bg-accent md:px-5"
                >
                  <div className="min-w-0">
                    <p className="text-body font-medium">{agency.name}</p>
                    <p className="text-small text-muted-foreground">
                      <span className="font-mono">{agency.membershipId}</span> · {agency.city}
                    </p>
                  </div>
                  <StatusBadge status={agency.standingStatus} />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(showNews || showPolicies) && (
        <Section muted>
          <div className={showNews && showPolicies ? "grid gap-10 lg:grid-cols-2" : "max-w-reading"}>
            {showNews && (
              <div>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 className="text-h2 font-semibold">Latest notices</h2>
                  <Link href="/news" className="text-small text-primary underline underline-offset-4">
                    All news
                  </Link>
                </div>
                <ul className="divide-y rounded-card border bg-card">
                  {latestNews.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={`/news/${item.slug}`}
                        className="block px-4 py-3.5 transition-colors duration-[120ms] hover:bg-accent"
                      >
                        <p className="text-body font-medium">{item.title}</p>
                        <p className="mt-1 text-caption text-muted-foreground">
                          {humanizeEnum(item.category)}
                          {item.publishedAt && ` · ${formatDate(item.publishedAt)}`}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {showPolicies && (
              <div>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 className="text-h2 font-semibold">Published policies</h2>
                  <Link href="/policies" className="text-small text-primary underline underline-offset-4">
                    All policies
                  </Link>
                </div>
                <ul className="divide-y rounded-card border bg-card">
                  {publicPolicies.map((policy) => (
                    <li key={policy.id}>
                      <Link
                        href={`/policies/${policy.slug}`}
                        className="block px-4 py-3.5 transition-colors duration-[120ms] hover:bg-accent"
                      >
                        <p className="text-body font-medium">{policy.title}</p>
                        <p className="mt-1 text-caption text-muted-foreground">
                          {humanizeEnum(policy.category)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>
      )}

      <JoinSteps fee={fee} reviewTime="2–4 weeks" />
    </>
  );
}
