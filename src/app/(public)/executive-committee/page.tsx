import { Mail, Phone, User } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { CalendarIcon, ProfileCard } from "@/components/ds";
import { SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { isPublicImageUrl } from "@/lib/public-media";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "Executive committee",
  description:
    "The elected KOBAEC executive committee responsible for policy, membership decisions and disciplinary matters.",
  path: "/executive-committee",
});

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
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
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
        <div className="grid grid-cols-1 justify-items-center gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 lg:items-start lg:gap-4">
          {members.map((member, index) => {
            const roleLabel = member.title ?? humanizeEnum(member.position);
            const termLabel = `From ${formatDate(member.termStart, { month: "short", year: "numeric" })}${
              member.termEnd
                ? ` to ${formatDate(member.termEnd, { month: "short", year: "numeric" })}`
                : ""
            }`;

            // Highlight the geometric center position in each 5-card desktop row cleanly
            // without introducing unequal titles, badges, or member hierarchy.
            const isCenterCard = index % 5 === 2;

            return (
              <div
                key={member.id}
                id={member.id}
                className="flex w-full max-w-80 flex-col scroll-mt-24"
              >
                <ProfileCard
                  headingLevel="h2"
                  compact
                  focal={isCenterCard}
                  name={member.user.name}
                  description={member.bio ? `${roleLabel} — ${member.bio}` : roleLabel}
                  image={
                    isPublicImageUrl(member.photoUrl)
                      ? { src: member.photoUrl, alt: member.user.name }
                      : undefined
                  }
                  verified
                  verifiedLabel="Current executive committee member"
                  stats={[{ icon: <CalendarIcon />, label: "Term", value: termLabel }]}
                />

                {(member.publicEmail || member.publicPhone) && (
                  <ul className="mt-3 space-y-1 px-2 text-xs text-muted-foreground">
                    {member.publicEmail && (
                      <li className="flex items-center gap-2">
                        <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                        <a
                          href={`mailto:${member.publicEmail}`}
                          className="truncate hover:text-foreground hover:underline"
                        >
                          {member.publicEmail}
                        </a>
                      </li>
                    )}
                    {member.publicPhone && (
                      <li className="flex items-center gap-2">
                        <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                        <a
                          href={`tel:${member.publicPhone}`}
                          className="hover:text-foreground hover:underline"
                        >
                          {member.publicPhone}
                        </a>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
