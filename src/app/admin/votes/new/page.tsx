import type { Metadata } from "next";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { VoteForm } from "@/app/admin/votes/new/vote-form";

export const metadata: Metadata = { title: "Create a vote" };
export const dynamic = "force-dynamic";

export default async function NewVotePage() {
  await requirePermission("votes.manage");

  const eligibleCount = await prisma.agency.count({
    where: { deletedAt: null, status: "ACTIVE" },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Create a vote"
        description="The electorate is frozen at creation. Agencies admitted later do not receive a ballot, and one suspended later keeps theirs."
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Voting", href: "/admin/votes" },
          { label: "New" },
        ]}
      />

      <VoteForm eligibleCount={eligibleCount} />
    </div>
  );
}
