import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/misc";
import { DisciplinaryForm } from "@/app/admin/disciplinary/new/disciplinary-form";

export const metadata: Metadata = { title: "Issue disciplinary action" };
export const dynamic = "force-dynamic";

export default async function NewDisciplinaryPage({
  searchParams,
}: {
  searchParams: Promise<{ agencyId?: string; complaintId?: string }>;
}) {
  await requirePermission("disciplinary.issue");
  const params = await searchParams;

  const [agencies, policies, complaint, priorActions] = await Promise.all([
    prisma.agency.findMany({
      where: { deletedAt: null, status: { not: "TERMINATED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, membershipId: true, status: true },
    }),
    prisma.policy.findMany({
      where: { deletedAt: null },
      orderBy: { title: "asc" },
      select: { id: true, title: true, category: true },
    }),
    params.complaintId
      ? prisma.complaint.findUnique({
          where: { id: params.complaintId },
          select: {
            id: true,
            referenceNumber: true,
            subject: true,
            category: true,
            status: true,
          },
        })
      : null,
    // Prior sanctions matter: a first warning after a final warning is wrong.
    params.agencyId
      ? prisma.disciplinaryAction.findMany({
          where: { agencyId: params.agencyId },
          orderBy: { effectiveFrom: "desc" },
          select: {
            id: true,
            referenceNumber: true,
            type: true,
            status: true,
            violation: true,
            effectiveFrom: true,
          },
        })
      : [],
  ]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={complaint ? `/admin/complaints/${complaint.id}` : "/admin/disciplinary"}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {complaint ? "Back to the complaint" : "All disciplinary actions"}
      </Link>

      <PageHeader
        title="Issue disciplinary action"
        description="Sanctions are permanent records. Set out the findings fully — this document has to stand on appeal."
      />

      {complaint && (
        <Alert variant="info" className="mb-6" title={`Arising from ${complaint.referenceNumber}`}>
          {complaint.subject}
        </Alert>
      )}

      <DisciplinaryForm
        agencies={agencies}
        policies={policies}
        defaultAgencyId={params.agencyId}
        complaintId={complaint?.id}
        priorActions={priorActions}
      />
    </div>
  );
}
