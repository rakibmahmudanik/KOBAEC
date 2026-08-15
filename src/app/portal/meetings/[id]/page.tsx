import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Video, Clock, Download, Users } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { PolicyContent } from "@/components/shared/policy-content";
import { RsvpForm } from "@/app/portal/meetings/[id]/rsvp-form";
import {
  formatDateTime,
  humanizeEnum,
  relativeTime,
  formatBytes,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Meeting" };
export const dynamic = "force-dynamic";

export default async function PortalMeetingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, deletedAt: null },
    include: {
      organizer: { select: { name: true } },
      attachments: {
        where: { deletedAt: null },
        select: { id: true, fileKey: true, fileName: true, fileSize: true },
      },
      attendees: {
        where: { userId: user.id },
        select: { id: true, rsvp: true, note: true },
      },
      _count: { select: { attendees: true } },
    },
  });

  if (!meeting) notFound();

  // Audience check — executive-only meetings are not visible to member agencies.
  const allowed =
    meeting.audienceScope === "ALL_MEMBERS" ||
    (meeting.audienceScope === "EXECUTIVE_ONLY" && user.systemRole === "EXECUTIVE");
  if (!allowed) notFound();

  const [attending, responded] = await Promise.all([
    prisma.meetingAttendee.count({
      where: { meetingId: meeting.id, rsvp: { in: ["ATTENDING", "ATTENDED"] } },
    }),
    prisma.meetingAttendee.count({
      where: { meetingId: meeting.id, rsvp: { not: "NO_RESPONSE" } },
    }),
  ]);

  const myAttendance = meeting.attendees[0];
  const isPast = meeting.scheduledAt < new Date();
  const isCancelled = meeting.status === "CANCELLED";

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/portal/meetings"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All meetings
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(meeting.type)}</Badge>
        <StatusBadge status={meeting.status} />
      </div>

      <PageHeader
        title={meeting.title}
        description={`Organised by ${meeting.organizer.name}`}
      />

      {isCancelled && (
        <Alert variant="destructive" className="mb-6" title="This meeting was cancelled">
          Check your notifications or contact the secretariat for the reason and any
          replacement date.
        </Alert>
      )}

      <Card className="mb-6">
        <CardContent className="p-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail icon={Clock} label="Date and time">
              {formatDateTime(meeting.scheduledAt)}
              {meeting.endsAt && ` — ${formatDateTime(meeting.endsAt)}`}
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {relativeTime(meeting.scheduledAt)}
              </span>
            </Detail>

            {meeting.location && (
              <Detail icon={MapPin} label="Location">
                {meeting.location}
              </Detail>
            )}

            {meeting.onlineMeetingUrl && (
              <Detail icon={Video} label="Online meeting">
                <a
                  href={meeting.onlineMeetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-primary hover:underline"
                >
                  Join the meeting
                </a>
              </Detail>
            )}

            <Detail icon={Users} label="Attendance">
              {attending} attending · {responded} of {meeting._count.attendees} responded
            </Detail>
          </dl>
        </CardContent>
      </Card>

      {/* RSVP — hidden once the meeting is over or cancelled. */}
      {!isPast && !isCancelled && (
        <Card className="mb-6 border-brand-200 dark:border-brand-800">
          <CardHeader>
            <CardTitle>Will you attend?</CardTitle>
          </CardHeader>
          <CardContent>
            <RsvpForm
              meetingId={meeting.id}
              currentRsvp={myAttendance?.rsvp ?? "NO_RESPONSE"}
              currentNote={myAttendance?.note ?? ""}
            />
          </CardContent>
        </Card>
      )}

      {meeting.description && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>About this meeting</CardTitle>
          </CardHeader>
          <CardContent>
            <PolicyContent content={meeting.description} />
          </CardContent>
        </Card>
      )}

      {meeting.agenda && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Agenda</CardTitle>
          </CardHeader>
          <CardContent>
            <PolicyContent content={meeting.agenda} />
          </CardContent>
        </Card>
      )}

      {meeting.minutesPublishedAt && meeting.minutes && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Minutes</CardTitle>
            <p className="text-sm text-muted-foreground">
              Published {formatDateTime(meeting.minutesPublishedAt)}
            </p>
          </CardHeader>
          <CardContent>
            <PolicyContent content={meeting.minutes} />

            {meeting.decisions && (
              <>
                <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Decisions
                </h3>
                <div className="mt-2">
                  <PolicyContent content={meeting.decisions} />
                </div>
              </>
            )}

            {meeting.resolutions && (
              <>
                <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Resolutions
                </h3>
                <div className="mt-2">
                  <PolicyContent content={meeting.resolutions} />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {meeting.attachments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {meeting.attachments.map((file) => (
                <li key={file.id}>
                  <a
                    href={`/api/files/${file.fileKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-accent"
                  >
                    <Download className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{file.fileName}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatBytes(file.fileSize)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 text-sm">{children}</dd>
      </div>
    </div>
  );
}
