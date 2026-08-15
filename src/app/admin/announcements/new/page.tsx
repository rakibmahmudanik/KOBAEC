import type { Metadata } from "next";

import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { AnnouncementForm } from "@/app/admin/announcements/new/announcement-form";

export const metadata: Metadata = { title: "New announcement" };

export default async function NewAnnouncementPage() {
  const user = await requirePermission("announcements.create");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="New announcement"
        description="Publish a notice to member agencies. Urgent and important notices are also emailed."
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Announcements", href: "/admin/announcements" },
          { label: "New" },
        ]}
      />

      <AnnouncementForm canPublish={user.permissions.has("announcements.publish")} />
    </div>
  );
}
