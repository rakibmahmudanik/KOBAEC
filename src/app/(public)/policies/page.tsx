import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { humanizeEnum } from "@/lib/utils";
import {
  Container,
  PageHeader,
  Card,
  EmptyState,
  StatusBadge,
  formatDate,
} from "@/components/kit";

export const metadata: Metadata = {
  title: "Policies & regulations",
  description:
    "The published standards every KOBAEC member agency operates under — code of conduct, recruitment, advertising, document ethics, complaints and discipline.",
};

export const revalidate = 600;

export default async function PublicPoliciesPage() {
  const policies = await prisma.policy.findMany({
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
  });

  return (
    <Container className="py-12 md:py-16">
      <PageHeader
        title="KOBAEC policies and regulations"
        description="Published standards accepted by member agencies as a condition of membership."
      />

      <div className="mt-8">
        {policies.length === 0 ? (
          <EmptyState
            title="No policies published publicly yet"
            description="Published policies will appear here."
          />
        ) : (
          <ul className="divide-y rounded-card border bg-card">
            {policies.map((policy) => {
              const current = policy.versions[0];
              return (
                <li key={policy.id}>
                  <Link
                    href={`/policies/${policy.slug}`}
                    className="flex flex-col gap-2 px-4 py-4 transition-colors duration-[120ms] hover:bg-accent sm:flex-row sm:items-center sm:justify-between md:px-5"
                  >
                    <div className="min-w-0 max-w-reading">
                      <p className="text-body font-semibold">{policy.title}</p>
                      {policy.summary && (
                        <p className="mt-1 text-small text-muted-foreground">{policy.summary}</p>
                      )}
                      <p className="mt-1.5 text-caption text-muted-foreground">
                        {humanizeEnum(policy.category)}
                        {current?.version && ` · Version ${current.version}`}
                        {current?.effectiveAt && ` · Effective ${formatDate(current.effectiveAt)}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {current?.requiresAcknowledgement && (
                        <StatusBadge status="PUBLISHED" label="Binding" />
                      )}
                      <span className="text-small text-primary">Read</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Card className="mt-10 max-w-reading">
        <h2 className="text-h3 font-semibold">Version control</h2>
        <p className="mt-2 text-small text-muted-foreground">
          KOBAEC never rewrites a published policy in place. When a policy changes, a new version is published and the previous version is archived — so the exact text an agency accepted, and the date it accepted it, remains on record.
        </p>
      </Card>
    </Container>
  );
}
