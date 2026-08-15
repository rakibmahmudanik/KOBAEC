import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Plus, Users, FileText } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Meetings" };
export const dynamic = "force-dynamic";

export default async function AdminMeetingsPage() {
  const user = await requirePermission("meetings.view");
  const now = new Date();

  const meetings = await prisma.meeting.findMany({
    where: { deletedAt: null },
    orderBy: { scheduledAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      scheduledAt: true,
      location: true,
      audienceScope: true,
      minutesPublishedAt: true,
      organizer: { select: { name: true } },
      _count: { select: { attendees: true } },
    },
  });

  // One grouped query beats N per-meeting counts on a 50-row list.
  const rsvpCounts = await prisma.meetingAttendee.groupBy({
    by: ["meetingId", "rsvp"],
    where: { meetingId: { in: meetings.map((m) => m.id) } },
    _count: true,
  });

  const attendingByMeeting = new Map<string, number>();
  const respondedByMeeting = new Map<string, number>();
  for (const row of rsvpCounts) {
    if (row.rsvp === "ATTENDING" || row.rsvp === "ATTENDED") {
      attendingByMeeting.set(
        row.meetingId,
        (attendingByMeeting.get(row.meetingId) ?? 0) + row._count,
      );
    }
    if (row.rsvp !== "NO_RESPONSE") {
      respondedByMeeting.set(
        row.meetingId,
        (respondedByMeeting.get(row.meetingId) ?? 0) + row._count,
      );
    }
  }

  const upcoming = meetings.filter(
    (m) => m.scheduledAt >= now && m.status !== "COMPLETED" && m.status !== "CANCELLED",
  );
  const rest = meetings.filter((m) => !upcoming.includes(m));

  return (
    <>
      <PageHeader
        title="Meetings"
        description="General, executive, emergency and committee meetings with attendance and minutes."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Meetings" }]}
        actions={
          user.permissions.has("meetings.manage") ? (
            <Button asChild>
              <Link href="/admin/meetings/new">
                <Plus className="size-4" />
                Schedule a meeting
              </Link>
            </Button>
          ) : undefined
        }
      />

      {meetings.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No meetings scheduled"
          description="Schedule a meeting to invite members, collect attendance responses and publish minutes."
          action={
            user.permissions.has("meetings.manage") ? (
              <Button asChild size="sm">
                <Link href="/admin/meetings/new">Schedule a meeting</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="mb-8">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Upcoming ({upcoming.length})
              </h2>
              <ul className="space-y-3">
                {upcoming.map((meeting) => (
                  <li key={meeting.id}>
                    <MeetingRow
                      meeting={meeting}
                      attending={attendingByMeeting.get(meeting.id) ?? 0}
                      responded={respondedByMeeting.get(meeting.id) ?? 0}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {rest.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Past and closed
              </h2>
              <ul className="space-y-3">
                {rest.map((meeting) => (
                  <li key={meeting.id}>
                    <MeetingRow
                      meeting={meeting}
                      attending={attendingByMeeting.get(meeting.id) ?? 0}
                      responded={respondedByMeeting.get(meeting.id) ?? 0}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}

function MeetingRow({
  meeting,
  attending,
  responded,
}: {
  meeting: {
    id: string;
    title: string;
    type: string;
    status: string;
    scheduledAt: Date;
    location: string | null;
    audienceScope: string;
    minutesPublishedAt: Date | null;
    organizer: { name: string };
    _count: { attendees: number };
  };
  attending: number;
  responded: number;
}) {
  return (
    <Link href={`/admin/meetings/${meeting.id}`} className="group block">
      <Card className="transition-shadow group-hover:shadow-md">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{humanizeEnum(meeting.type)}</Badge>
            <StatusBadge status={meeting.status} />
            <Badge variant="secondary">{humanizeEnum(meeting.audienceScope)}</Badge>
            {meeting.minutesPublishedAt && (
              <Badge variant="success">
                <FileText className="size-3" aria-hidden="true" />
                Minutes published
              </Badge>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              {relativeTime(meeting.scheduledAt)}
            </span>
          </div>

          <h3 className="mt-2 font-semibold group-hover:text-primary">{meeting.title}</h3>

          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateTime(meeting.scheduledAt)}
            {meeting.location && ` · ${meeting.location}`} · organised by{" "}
            {meeting.organizer.name}
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="size-3.5" aria-hidden="true" />
            {attending} attending · {responded} of {meeting._count.attendees} responded
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
