import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/misc";
import { ComplaintForm } from "@/app/portal/complaints/new/complaint-form";

export const metadata: Metadata = { title: "File a complaint" };
export const dynamic = "force-dynamic";

export default async function NewComplaintPage() {
  const user = await requireAuth();

  if (!user.permissions.has("complaints.submit")) redirect("/portal/complaints");

  // Every member except the complainant's own agency is a possible respondent.
  const agencies = await prisma.agency.findMany({
    where: {
      deletedAt: null,
      id: { not: user.agencyId ?? undefined },
      status: { in: ["ACTIVE", "SUSPENDED"] },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, membershipId: true, city: true },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/portal/complaints"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All complaints
      </Link>

      <PageHeader
        title="File a complaint"
        description="Complaints are handled under the published Complaint Policy: acknowledgement within five working days, the agency complained of gets fourteen days to respond, then investigation and a written decision."
      />

      <Alert variant="info" className="mb-6" title="Before you file">
        <ul className="mt-1.5 space-y-1 text-sm">
          <li>
            — KOBAEC can act on the conduct of its <strong>member agencies</strong>. It
            cannot act against a non-member, influence a visa or admission decision, or
            recover money on your behalf.
          </li>
          <li>
            — Evidence matters more than argument. Attach the messages, receipts,
            screenshots or documents that show what happened.
          </li>
          <li>
            — The substance of your complaint is given to the agency concerned so they can
            respond. That is a requirement of a fair process, not an option.
          </li>
          <li>
            — Do not attach a student&apos;s full identity documents unless they are the
            evidence itself. The Document Ethics Policy applies here too.
          </li>
        </ul>
      </Alert>

      <ComplaintForm agencies={agencies} />
    </div>
  );
}
