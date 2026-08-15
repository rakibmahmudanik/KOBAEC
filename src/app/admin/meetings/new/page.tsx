import type { Metadata } from "next";

import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { MeetingForm } from "@/app/admin/meetings/new/meeting-form";

export const metadata: Metadata = { title: "Schedule a meeting" };

export default async function NewMeetingPage() {
  await requirePermission("meetings.manage");

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Schedule a meeting"
        description="Attendee records are created for everyone in the selected audience, so response rates are measured against a known total."
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Meetings", href: "/admin/meetings" },
          { label: "New" },
        ]}
      />

      <MeetingForm />
    </div>
  );
}
