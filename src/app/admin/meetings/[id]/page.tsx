import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Video, Clock, Users, FileText } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PolicyContent } from "@/components/shared/policy-content";
import { MinutesForm } from "@/app/admin/meetings/[id]/minutes-form";
import { MeetingStatusActions } from "@/app/admin/meetings/[id]/status-actions";
import { formatDateTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Meeting" };
export const dynamic = "force-dynamic";

export default async function AdminMeetingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("meetings.view");
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, deletedAt: null },
    include: {
      organizer: { select: { name: true } },
      attendees: {
        orderBy: { rsvp: "asc" },
        include: {
          user: { select: { name: true, email: true } },
          agency: { select: { name: true, membershipId: true } },
        },
      },
      attachments: {
        where: { deletedAt: null },
        select: { id: true, fileKey: true, fileName: true },
      },
    },
  });

  if (!meeting) notFound();

  const attending = meeting.attendees.filter(
    (a) => a.rsvp === "ATTENDING" || a.rsvp === "ATTENDED",
  );
  const notAttending = meeting.attendees.filter((a) => a.rsvp === "NOT_ATTENDING");
  const maybe = meeting.attendees.filter((a) => a.rsvp === "MAYBE");
  const noResponse = meeting.attendees.filter((a) => a.rsvp === "NO_RESPONSE");

  const responseRate =
    meeting.attendees.length > 0
      ? Math.round(
          ((meeting.attendees.length - noResponse.length) / meeting.attendees.length) * 100,
        )
      : 0;

  return (
    <>
      <Link
        href="/admin/meetings"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All meetings
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="outline">{humanizeEnum(meeting.type)}</Badge>
        <StatusBadge status={meeting.status} />
        <Badge variant="secondary">{humanizeEnum(meeting.audienceScope)}</Badge>
      </div>

      <PageHeader
        title={meeting.title}
        description={`${formatDateTime(meeting.scheduledAt)} · organised by ${meeting.organizer.name}`}
        actions={
          user.permissions.has("meetings.manage") ? (
            <MeetingStatusActions
              meetingId={meeting.id}
              title={meeting.title}
              status={meeting.status}
            />
          ) : undefined
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Invited" value={meeting.attendees.length} />
        <Stat label="Attending" value={attending.length} tone="success" />
        <Stat label="Not attending" value={notAttending.length} />
        <Stat label="Response rate" value={`${responseRate}%`} />
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="attendance">
            Attendance ({meeting.attendees.length})
          </TabsTrigger>
          <TabsTrigger value="minutes">Minutes</TabsTrigger>
        </TabsList>

        <TabsContent value="details">
          <Card>
            <CardContent className="p-6">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail icon={Clock} label="Date and time">
                  {formatDateTime(meeting.scheduledAt)}
                  {meeting.endsAt && ` — ${formatDateTime(meeting.endsAt)}`}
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
                      {meeting.onlineMeetingUrl}
                    </a>
                  </Detail>
                )}
              </dl>

              {meeting.description && (
                <div className="mt-6 border-t border-border pt-5">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Description
                  </h3>
                  <div className="mt-2">
                    <PolicyContent content={meeting.description} />
                  </div>
                </div>
              )}

              {meeting.agenda && (
                <div className="mt-6 border-t border-border pt-5">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Agenda
                  </h3>
                  <div className="mt-2">
                    <PolicyContent content={meeting.agenda} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <div className="grid gap-4 lg:grid-cols-2">
            <AttendeeGroup title="Attending" attendees={attending} />
            <AttendeeGroup title="Not attending" attendees={notAttending} />
            <AttendeeGroup title="Maybe" attendees={maybe} />
            <AttendeeGroup title="No response" attendees={noResponse} />
          </div>
        </TabsContent>

        <TabsContent value="minutes">
          {meeting.minutesPublishedAt ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
                  Minutes published {formatDateTime(meeting.minutesPublishedAt)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PolicyContent content={meeting.minutes ?? ""} />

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
          ) : user.permissions.has("meetings.minutes.publish") ? (
            <MinutesForm meetingId={meeting.id} />
          ) : (
            <EmptyState
              icon={FileText}
              title="Minutes not published yet"
              description="Publishing minutes requires the meetings.minutes.publish permission."
            />
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone?: "success";
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p
          className={
            tone === "success"
              ? "mt-1 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400"
              : "mt-1 text-2xl font-semibold tabular-nums"
          }
        >
          {value}
        </p>
      </CardContent>
    </Card>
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

function AttendeeGroup({
  title,
  attendees,
}: {
  title: string;
  attendees: {
    id: string;
    note: string | null;
    user: { name: string; email: string };
    agency: { name: string; membershipId: string | null } | null;
  }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="size-4 text-muted-foreground" aria-hidden="true" />
          {title} ({attendees.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {attendees.length === 0 ? (
          <p className="text-sm text-muted-foreground">None.</p>
        ) : (
          <ul className="divide-y divide-border">
            {attendees.map((attendee) => (
              <li key={attendee.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-sm font-medium">
                  {attendee.agency?.name ?? attendee.user.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {attendee.user.name}
                  {attendee.agency?.membershipId && ` · ${attendee.agency.membershipId}`}
                </p>
                {attendee.note && (
                  <p className="mt-1 text-xs italic text-muted-foreground">
                    “{attendee.note}”
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
