import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, MapPin, Video, Clock } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Meetings" };
export const dynamic = "force-dynamic";

export default async function PortalMeetingsPage() {
  const user = await requireAuth();
  const now = new Date();

  // Members see meetings addressed to all members; executives also see their own.
  const scopes: ("ALL_MEMBERS" | "EXECUTIVE_ONLY")[] =
    user.systemRole === "EXECUTIVE" ? ["ALL_MEMBERS", "EXECUTIVE_ONLY"] : ["ALL_MEMBERS"];

  const [upcoming, past] = await Promise.all([
    prisma.meeting.findMany({
      where: {
        deletedAt: null,
        audienceScope: { in: scopes },
        scheduledAt: { gte: now },
        status: { notIn: ["COMPLETED"] },
      },
      orderBy: { scheduledAt: "asc" },
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        scheduledAt: true,
        location: true,
        onlineMeetingUrl: true,
        attendees: {
          where: { userId: user.id },
          select: { rsvp: true },
        },
        _count: { select: { attendees: true } },
      },
    }),
    prisma.meeting.findMany({
      where: {
        deletedAt: null,
        audienceScope: { in: scopes },
        OR: [{ scheduledAt: { lt: now } }, { status: "COMPLETED" }],
      },
      orderBy: { scheduledAt: "desc" },
      take: 15,
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        scheduledAt: true,
        minutesPublishedAt: true,
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Meetings"
        description="Association meetings, agendas and published minutes. Confirm your attendance so quorum can be planned."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Meetings" }]}
      />

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Upcoming ({upcoming.length})
        </h2>

        {upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming meetings"
            description="Scheduled meetings appear here, and you will be notified when one is announced."
          />
        ) : (
          <ul className="space-y-3">
            {upcoming.map((meeting) => {
              const myRsvp = meeting.attendees[0]?.rsvp;

              return (
                <li key={meeting.id}>
                  <Link href={`/portal/meetings/${meeting.id}`} className="group block">
                    <Card className="transition-shadow group-hover:shadow-md">
                      <CardContent className="p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">{humanizeEnum(meeting.type)}</Badge>
                          <StatusBadge status={meeting.status} />
                          {myRsvp && myRsvp !== "NO_RESPONSE" ? (
                            <StatusBadge status={myRsvp} />
                          ) : (
                            <Badge variant="warning">Response needed</Badge>
                          )}
                        </div>

                        <h3 className="mt-2 font-semibold group-hover:text-primary">
                          {meeting.title}
                        </h3>

                        <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          <li className="flex items-center gap-1.5">
                            <Clock className="size-3.5" aria-hidden="true" />
                            {formatDateTime(meeting.scheduledAt)} (
                            {relativeTime(meeting.scheduledAt)})
                          </li>
                          {meeting.location && (
                            <li className="flex items-center gap-1.5">
                              <MapPin className="size-3.5" aria-hidden="true" />
                              {meeting.location}
                            </li>
                          )}
                          {meeting.onlineMeetingUrl && (
                            <li className="flex items-center gap-1.5">
                              <Video className="size-3.5" aria-hidden="true" />
                              Online
                            </li>
                          )}
                        </ul>
                      </CardContent>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Past meetings
          </h2>

          <Card>
            <CardContent className="p-2">
              <ul className="divide-y divide-border">
                {past.map((meeting) => (
                  <li key={meeting.id}>
                    <Link
                      href={`/portal/meetings/${meeting.id}`}
                      className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{meeting.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {humanizeEnum(meeting.type)} · {formatDateTime(meeting.scheduledAt)}
                        </span>
                      </span>
                      {meeting.minutesPublishedAt ? (
                        <Badge variant="success">Minutes available</Badge>
                      ) : (
                        <Badge variant="neutral">No minutes yet</Badge>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </>
  );
}
