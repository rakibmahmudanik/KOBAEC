import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { humanizeEnum } from "@/lib/utils";
import {
  Container,
  PageHeader,
  Card,
  EmptyState,
  formatDate,
  buttonClass,
} from "@/components/kit";

export const metadata: Metadata = {
  title: "Executive committee",
  description:
    "The elected KOBAEC executive committee responsible for policy, membership decisions and disciplinary matters.",
};

export const revalidate = 3600;

export default async function ExecutiveCommitteePage() {
  const members = await prisma.executivePosition.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ displayOrder: "asc" }],
    select: {
      id: true,
      position: true,
      title: true,
      bio: true,
      publicEmail: true,
      publicPhone: true,
      termStart: true,
      termEnd: true,
      user: { select: { name: true } },
    },
  });

  return (
    <Container className="py-12 md:py-16">
      <div className="mb-6">
        <Link href="/about" className="text-small text-muted-foreground hover:text-foreground">
          ← About KOBAEC
        </Link>
      </div>

      <PageHeader
        title="Executive committee"
        description="The committee adopts KOBAEC policy, decides membership applications referred to it, and hears complaints and appeals."
      />

      <div className="mt-8">
        {members.length === 0 ? (
          <EmptyState
            title="Committee not published yet"
            description="Executive committee members will be listed here once appointed."
            action={
              <Link href="/about" className={buttonClass({ variant: "secondary", size: "sm" })}>
                About KOBAEC
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((member) => (
              <Card key={member.id}>
                <h2 className="text-h3 font-semibold">{member.user.name}</h2>
                <p className="mt-1 text-small font-medium text-primary">
                  {member.title ?? humanizeEnum(member.position)}
                </p>

                {member.bio && (
                  <p className="mt-3 text-small text-muted-foreground">{member.bio}</p>
                )}

                <p className="mt-4 border-t pt-3 text-caption text-muted-foreground">
                  Term from {formatDate(member.termStart)}
                  {member.termEnd ? ` to ${formatDate(member.termEnd)}` : " (current)"}
                </p>

                {(member.publicEmail || member.publicPhone) && (
                  <ul className="mt-3 space-y-1 text-small">
                    {member.publicEmail && (
                      <li>
                        <a
                          href={`mailto:${member.publicEmail}`}
                          className="text-primary underline underline-offset-4"
                        >
                          {member.publicEmail}
                        </a>
                      </li>
                    )}
                    {member.publicPhone && (
                      <li>
                        <a
                          href={`tel:${member.publicPhone}`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {member.publicPhone}
                        </a>
                      </li>
                    )}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}
