import type { Metadata } from "next";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { NewDiscussionForm } from "@/app/portal/discussions/new/new-discussion-form";

export const metadata: Metadata = { title: "New discussion" };
export const dynamic = "force-dynamic";

export default async function NewDiscussionPage() {
  const user = await requireAuth();
  if (!user.permissions.has("discussions.post")) redirect("/portal/discussions");

  const categories = await prisma.discussionCategory.findMany({
    where: { isActive: true },
    orderBy: { displayOrder: "asc" },
    select: { id: true, name: true, description: true },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Start a discussion"
        description="Posts are visible to every KOBAEC member agency and to the secretariat."
        breadcrumbs={[
          { label: "Portal", href: "/portal" },
          { label: "Discussions", href: "/portal/discussions" },
          { label: "New" },
        ]}
      />

      <NewDiscussionForm categories={categories} />
    </div>
  );
}
