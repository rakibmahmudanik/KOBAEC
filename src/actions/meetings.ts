"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/session";
import { uploadFile } from "@/lib/storage";
import { notify, resolveAudience, absoluteUrl } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";
import { writeAudit } from "@/lib/audit";
import { fieldErrors, blankToUndefined } from "@/lib/validations";
import { formatDateTime } from "@/lib/utils";

export type MeetingActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const meetingSchema = z.object({
  title: z.string().trim().min(3, "Enter a meeting title"),
  type: z.enum(["GENERAL", "EXECUTIVE", "EMERGENCY", "COMMITTEE"]),
  scheduledAt: z.coerce.date({ errorMap: () => ({ message: "Enter a valid date and time" }) }),
  endsAt: z.preprocess(blankToUndefined, z.coerce.date().optional()),
  location: z.string().trim().optional(),
  onlineMeetingUrl: z
    .string()
    .trim()
    .url("Enter a full URL including https://")
    .optional()
    .or(z.literal("")),
  description: z.string().trim().optional(),
  agenda: z.string().trim().optional(),
  audienceScope: z.enum(["ALL_MEMBERS", "EXECUTIVE_ONLY", "ADMINS_ONLY"]),
  notifyNow: z.coerce.boolean().default(false),
});

/**
 * Creates a meeting and, optionally, invites its audience.
 *
 * Attendee rows are created up front for everyone in scope so RSVP tracking
 * starts from a known denominator — "12 of 47 responded" needs the 47.
 */
export async function createMeeting(
  _prev: MeetingActionState,
  formData: FormData,
): Promise<MeetingActionState> {
  const user = await requirePermission("meetings.manage");

  const raw = Object.fromEntries(formData.entries());
  const parsed = meetingSchema.safeParse({
    ...raw,
    notifyNow: raw.notifyNow === "on",
    endsAt: raw.endsAt || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Some fields need correcting.",
      errors: fieldErrors(parsed.error),
    };
  }

  const data = parsed.data;

  if (data.endsAt && data.endsAt <= data.scheduledAt) {
    return { ok: false, errors: { endsAt: ["End time must be after the start time"] } };
  }

  if (!data.location && !data.onlineMeetingUrl) {
    return {
      ok: false,
      errors: { location: ["Give a physical location, an online link, or both"] },
    };
  }

  const meeting = await prisma.meeting.create({
    data: {
      title: data.title,
      type: data.type,
      scheduledAt: data.scheduledAt,
      endsAt: data.endsAt,
      location: data.location || null,
      onlineMeetingUrl: data.onlineMeetingUrl || null,
      description: data.description || null,
      agenda: data.agenda || null,
      audienceScope: data.audienceScope,
      organizerId: user.id,
      status: "SCHEDULED",
    },
  });

  const audienceIds = await resolveAudience(data.audienceScope);

  if (audienceIds.length > 0) {
    const attendees = await prisma.user.findMany({
      where: { id: { in: audienceIds } },
      select: { id: true, agencyId: true },
    });

    await prisma.meetingAttendee.createMany({
      data: attendees.map((a) => ({
        meetingId: meeting.id,
        userId: a.id,
        agencyId: a.agencyId,
      })),
      skipDuplicates: true,
    });
  }

  await writeAudit({
    userId: user.id,
    action: "CREATE",
    entityType: "Meeting",
    entityId: meeting.id,
    entityLabel: meeting.title,
    description: `${user.name} scheduled the ${data.type.toLowerCase()} meeting "${data.title}" for ${formatDateTime(data.scheduledAt)}`,
  });

  if (data.notifyNow && audienceIds.length > 0) {
    const url = absoluteUrl(`/portal/meetings/${meeting.id}`);
    await notify({
      userIds: audienceIds,
      type: "MEETING_CREATED",
      title: `Meeting scheduled: ${data.title}`,
      body: `${formatDateTime(data.scheduledAt)}${data.location ? ` · ${data.location}` : ""}`,
      actionUrl: `/portal/meetings/${meeting.id}`,
      entityType: "Meeting",
      entityId: meeting.id,
      email: {
        subject: `KOBAEC meeting: ${data.title}`,
        html: `<p>A ${data.type.toLowerCase()} meeting has been scheduled.</p>
               <p><strong>${data.title}</strong><br>${formatDateTime(data.scheduledAt)}${
                 data.location ? `<br>${data.location}` : ""
               }</p>
               <p><a href="${url}">View the agenda and confirm attendance</a></p>`,
      },
    });
  }

  revalidatePath("/admin/meetings");
  revalidatePath("/portal/meetings");
  redirect(`/admin/meetings/${meeting.id}`);
}

const rsvpSchema = z.object({
  meetingId: z.string().min(1),
  rsvp: z.enum(["ATTENDING", "NOT_ATTENDING", "MAYBE"]),
  note: z.string().trim().optional(),
});

export async function respondToMeeting(
  _prev: MeetingActionState,
  formData: FormData,
): Promise<MeetingActionState> {
  const user = await requireAuth();

  const parsed = rsvpSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const meeting = await prisma.meeting.findFirst({
    where: { id: parsed.data.meetingId, deletedAt: null },
    select: { id: true, status: true, scheduledAt: true },
  });
  if (!meeting) return { ok: false, message: "Meeting not found." };

  if (meeting.status === "CANCELLED") {
    return { ok: false, message: "This meeting has been cancelled." };
  }

  // Upsert covers members added to the audience after the meeting was created.
  await prisma.meetingAttendee.upsert({
    where: { meetingId_userId: { meetingId: meeting.id, userId: user.id } },
    create: {
      meetingId: meeting.id,
      userId: user.id,
      agencyId: user.agencyId,
      rsvp: parsed.data.rsvp,
      respondedAt: new Date(),
      note: parsed.data.note || null,
    },
    update: {
      rsvp: parsed.data.rsvp,
      respondedAt: new Date(),
      note: parsed.data.note || null,
    },
  });

  revalidatePath(`/portal/meetings/${meeting.id}`);
  revalidatePath(`/admin/meetings/${meeting.id}`);

  return { ok: true, message: "Your response has been recorded." };
}

const minutesSchema = z.object({
  meetingId: z.string().min(1),
  minutes: z.string().trim().min(20, "Minutes are too short to publish"),
  decisions: z.string().trim().optional(),
  resolutions: z.string().trim().optional(),
});

/**
 * Publishes minutes and closes the meeting.
 *
 * Minutes are the association's formal record of what was decided, so
 * publishing also stamps the meeting COMPLETED and notifies the audience.
 */
export async function publishMinutes(
  _prev: MeetingActionState,
  formData: FormData,
): Promise<MeetingActionState> {
  const user = await requirePermission("meetings.minutes.publish");

  const parsed = minutesSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const meeting = await prisma.meeting.findFirst({
    where: { id: parsed.data.meetingId, deletedAt: null },
    select: { id: true, title: true, audienceScope: true },
  });
  if (!meeting) return { ok: false, message: "Meeting not found." };

  await prisma.meeting.update({
    where: { id: meeting.id },
    data: {
      minutes: parsed.data.minutes,
      decisions: parsed.data.decisions || null,
      resolutions: parsed.data.resolutions || null,
      minutesPublishedAt: new Date(),
      status: "COMPLETED",
    },
  });

  const file = formData.get("attachment");
  if (file instanceof File && file.size > 0) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await uploadFile(`meetings/${meeting.id}`, {
        name: file.name,
        size: file.size,
        type: file.type,
        buffer,
      });
      await prisma.attachment.create({
        data: {
          meetingId: meeting.id,
          fileKey: stored.key,
          fileName: stored.fileName,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: user.id,
        },
      });
    } catch (error) {
      console.error("[meetings] minutes attachment failed", error);
    }
  }

  await writeAudit({
    userId: user.id,
    action: "PUBLISH",
    entityType: "Meeting",
    entityId: meeting.id,
    entityLabel: meeting.title,
    description: `${user.name} published minutes for "${meeting.title}"`,
  });

  await notify({
    userIds: await resolveAudience(meeting.audienceScope),
    type: "MEETING_REMINDER",
    title: `Minutes published: ${meeting.title}`,
    body: "The record of decisions and resolutions is now available.",
    actionUrl: `/portal/meetings/${meeting.id}`,
    entityType: "Meeting",
    entityId: meeting.id,
  });

  revalidatePath(`/admin/meetings/${meeting.id}`);
  revalidatePath(`/portal/meetings/${meeting.id}`);

  return { ok: true, message: "Minutes published." };
}

export async function changeMeetingStatus(
  _prev: MeetingActionState,
  formData: FormData,
): Promise<MeetingActionState> {
  const user = await requirePermission("meetings.manage");

  const meetingId = String(formData.get("meetingId") ?? "");
  const status = String(formData.get("status") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!["IN_PROGRESS", "COMPLETED", "CANCELLED", "POSTPONED"].includes(status)) {
    return { ok: false, message: "Unknown meeting status." };
  }

  if ((status === "CANCELLED" || status === "POSTPONED") && reason.length < 10) {
    return { ok: false, errors: { reason: ["Give a reason of at least 10 characters"] } };
  }

  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { id: true, title: true, status: true, audienceScope: true },
  });
  if (!meeting) return { ok: false, message: "Meeting not found." };

  await prisma.meeting.update({
    where: { id: meetingId },
    data: { status: status as never },
  });

  await writeAudit({
    userId: user.id,
    action: "UPDATE",
    entityType: "Meeting",
    entityId: meetingId,
    entityLabel: meeting.title,
    description: `${user.name} changed "${meeting.title}" from ${meeting.status} to ${status}${reason ? `. Reason: ${reason}` : ""}`,
    oldValue: { status: meeting.status },
    newValue: { status, reason: reason || null },
  });

  // Members organise their week around these — a cancellation must reach them.
  if (status === "CANCELLED" || status === "POSTPONED") {
    const audienceIds = await resolveAudience(meeting.audienceScope);
    await notify({
      userIds: audienceIds,
      type: "MEETING_REMINDER",
      title: `Meeting ${status.toLowerCase()}: ${meeting.title}`,
      body: reason,
      actionUrl: `/portal/meetings/${meetingId}`,
      entityType: "Meeting",
      entityId: meetingId,
    });

    const recipients = await prisma.user.findMany({
      where: { id: { in: audienceIds } },
      select: { email: true },
    });

    void sendEmail({
      to: recipients.map((r) => r.email),
      subject: `KOBAEC meeting ${status.toLowerCase()}: ${meeting.title}`,
      html: `<p>The meeting <strong>${meeting.title}</strong> has been ${status.toLowerCase()}.</p><p>${reason}</p>`,
    });
  }

  revalidatePath("/admin/meetings");
  revalidatePath(`/admin/meetings/${meetingId}`);
  revalidatePath("/portal/meetings");

  return { ok: true, message: `Meeting marked ${status.toLowerCase()}.` };
}

/** Records who actually attended, for the minutes. */
export async function markAttendance(
  _prev: MeetingActionState,
  formData: FormData,
): Promise<MeetingActionState> {
  await requirePermission("meetings.manage");

  const meetingId = String(formData.get("meetingId") ?? "");
  const attendeeId = String(formData.get("attendeeId") ?? "");
  const attended = formData.get("attended") === "true";

  await prisma.meetingAttendee.update({
    where: { id: attendeeId },
    data: {
      rsvp: attended ? "ATTENDED" : "ABSENT",
      checkedInAt: attended ? new Date() : null,
    },
  });

  revalidatePath(`/admin/meetings/${meetingId}`);
  return { ok: true };
}
