import Link from "next/link";
import { unstable_cache } from "next/cache";
import { ScrollText, ArrowRight } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { AosInit } from "@/components/motion/aos-init";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "Policies & regulations",
  description:
    "Published standards every KOBAEC member agency operates under — code of conduct, recruitment, advertising, document ethics, complaints and discipline.",
  path: "/policies",
});

export const revalidate = 600;

const getPublicPolicies = unstable_cache(
  () =>
    prisma.policy.findMany({
      where: {
        deletedAt: null,
        isPublic: true,
        versions: { some: { status: "PUBLISHED" } },
      },
      orderBy: [{ displayOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        summary: true,
        versions: {
          where: { status: "PUBLISHED" },
          take: 1,
          select: {
            version: true,
            publishedAt: true,
            effectiveAt: true,
            requiresAcknowledgement: true,
          },
        },
      },
    }),
  ["public-policies-list"],
  { revalidate: 600, tags: ["policies"] },
);

export default async function PublicPoliciesPage() {
  const policies = await getPublicPolicies();

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <AosInit />
      <SectionHeading
        eyebrow="Standards"
        title="KOBAEC policies and regulations"
        description="These are the standards every member agency accepts as a condition of membership. They are published in full so students, parents and universities can hold members to them."
      />

      {policies.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No policies published publicly yet"
          description="Published policies will appear here."
        />
      ) : (
        <div data-aos="fade" className="space-y-4">
          {policies.map((policy) => {
            const current = policy.versions[0];
            return (
              <Link
                key={policy.id}
                href={`/policies/${policy.slug}`}
                className="group block"
              >
                <Card className="transition-[box-shadow,border-color] group-hover:border-foreground/20 group-hover:shadow-ds-lift">
                  <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-ds-control border border-border bg-muted/60 text-primary">
                      <ScrollText className="size-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{humanizeEnum(policy.category)}</Badge>
                        <Badge variant="secondary">Version {current?.version}</Badge>
                        {current?.requiresAcknowledgement && (
                          <Badge variant="info">Acknowledgement required</Badge>
                        )}
                      </div>

                      <h2 className="mt-2 font-semibold group-hover:text-primary">
                        {policy.title}
                      </h2>

                      {policy.summary && (
                        <p className="mt-1 text-sm text-muted-foreground">{policy.summary}</p>
                      )}

                      <p className="mt-2 text-xs text-muted-foreground">
                        Effective {formatDate(current?.effectiveAt)} · published{" "}
                        {formatDate(current?.publishedAt)}
                      </p>
                    </div>

                    <ArrowRight
                      className="hidden size-4 shrink-0 text-muted-foreground sm:block"
                      aria-hidden="true"
                    />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <Card className="mt-10 border-dashed">
        <CardContent className="p-6">
          <h2 className="font-semibold">Version control</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            KOBAEC never rewrites a published policy in place. When a policy changes, a
            new version is published and the previous version is archived — so the exact
            text an agency accepted, and the date it accepted it, remains on record.
            Members are notified when a new version requires acknowledgement.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
