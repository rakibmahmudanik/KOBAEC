import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Gavel } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { getComplaintForUser } from "@/actions/complaints";
import { canManageWorkflow, canRespond } from "@/lib/complaint-access";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { ComplaintDetail } from "@/components/shared/complaint-detail";
import { ComplaintResponseForm } from "@/components/shared/complaint-response-form";
import { ComplaintWorkflowPanel } from "@/app/admin/complaints/[id]/workflow-panel";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Complaint" };
export const dynamic = "force-dynamic";

export default async function AdminComplaintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;

  const result = await getComplaintForUser(id, user);
  if (!result) notFound();

  const { complaint, role } = result;
  const canManage = canManageWorkflow(role);

  const handlers = canManage
    ? await prisma.user.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          systemRole: { in: ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"] },
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, systemRole: true },
      })
    : [];

  const canIssueDiscipline =
    user.permissions.has("disciplinary.issue") &&
    complaint.respondentAgency !== null &&
    ["INVESTIGATION", "HEARING", "DECISION_PENDING", "RESOLVED"].includes(
      complaint.status,
    );

  return (
    <>
      <Link
        href="/admin/complaints"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All complaints
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={complaint.status} />
        <Badge variant="outline">{humanizeEnum(complaint.category)}</Badge>
        <StatusBadge status={complaint.severity} showIcon={false} />
        <span className="font-mono text-xs text-muted-foreground">
          {complaint.referenceNumber}
        </span>
      </div>

      <PageHeader
        title={complaint.subject}
        actions={
          canIssueDiscipline ? (
            <Button asChild variant="destructive">
              <Link
                href={`/admin/disciplinary/new?agencyId=${complaint.respondentAgency!.id}&complaintId=${complaint.id}`}
              >
                <Gavel className="size-4" />
                Issue disciplinary action
              </Link>
            </Button>
          ) : undefined
        }
      />

      {role === "OBSERVER" && (
        <Alert variant="info" className="mb-6" title="Read-only oversight view">
          You can see that this complaint exists and its status, but not its evidence or
          the handling team&apos;s internal notes. Those require handler rights or party
          status.
        </Alert>
      )}

      <ComplaintDetail
        complaint={complaint}
        role={role}
        agencyLinkBase="/admin/members"
      />

      {canManage && (
        <div className="mt-6">
          <ComplaintWorkflowPanel
            complaintId={complaint.id}
            currentStatus={complaint.status}
            assignedToId={complaint.assignedTo?.id ?? null}
            handlers={handlers}
          />
        </div>
      )}

      {canRespond(role) && (
        <ComplaintResponseForm
          complaintId={complaint.id}
          canPostInternal={canManage}
          isParty={role === "COMPLAINANT" || role === "RESPONDENT"}
        />
      )}
    </>
  );
}
