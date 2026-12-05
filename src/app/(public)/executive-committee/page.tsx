import type { Metadata } from "next";
import { Mail, Phone, User } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum } from "@/lib/utils";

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
      photoUrl: true,
      publicEmail: true,
      publicPhone: true,
      termStart: true,
      termEnd: true,
      user: { select: { name: true } },
    },
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:py-20">
      <SectionHeading
        eyebrow="Leadership"
        title="Executive committee"
        description="The committee adopts KOBAEC policy, decides membership applications referred to it, and hears complaints and appeals."
      />

      {members.length === 0 ? (
        <EmptyState
          icon={User}
          title="Committee not published yet"
          description="Executive committee members will be listed here once appointed."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => (
            <Card key={member.id} className="h-full">
              <CardContent className="p-6">
                <div className="flex size-14 items-center justify-center rounded-full bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
                  <User className="size-6" aria-hidden="true" />
                </div>

                <h2 className="mt-4 font-semibold">{member.user.name}</h2>
                <Badge variant="secondary" className="mt-1.5">
                  {member.title ?? humanizeEnum(member.position)}
                </Badge>

                {member.bio && (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {member.bio}
                  </p>
                )}

                <p className="mt-3 text-xs text-muted-foreground">
                  Term from {formatDate(member.termStart, { month: "short", year: "numeric" })}
                  {member.termEnd
                    ? ` to ${formatDate(member.termEnd, { month: "short", year: "numeric" })}`
                    : " (current)"}
                </p>

                {(member.publicEmail || member.publicPhone) && (
                  <ul className="mt-4 space-y-1.5 border-t border-border pt-3 text-sm">
                    {member.publicEmail && (
                      <li className="flex items-center gap-2">
                        <Mail className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        <a
                          href={`mailto:${member.publicEmail}`}
                          className="truncate hover:text-primary"
                        >
                          {member.publicEmail}
                        </a>
                      </li>
                    )}
                    {member.publicPhone && (
                      <li className="flex items-center gap-2">
                        <Phone className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        <a href={`tel:${member.publicPhone}`} className="hover:text-primary">
                          {member.publicPhone}
                        </a>
                      </li>
                    )}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
