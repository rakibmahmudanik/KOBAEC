import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { getComplaintForUser } from "@/actions/complaints";
import { canRespond } from "@/lib/complaint-access";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { ComplaintDetail } from "@/components/shared/complaint-detail";
import { ComplaintResponseForm } from "@/components/shared/complaint-response-form";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Complaint" };
export const dynamic = "force-dynamic";

export default async function PortalComplaintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;
  const { submitted } = await searchParams;

  const result = await getComplaintForUser(id, user);
  if (!result) notFound();

  const { complaint, role } = result;
  const isRespondent = role === "RESPONDENT";
  const isClosed = ["RESOLVED", "CLOSED", "DISMISSED"].includes(complaint.status);

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/portal/complaints"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All complaints
      </Link>

      {submitted === "1" && (
        <Alert variant="success" className="mb-6" title="Complaint filed">
          Reference <span className="font-mono">{complaint.referenceNumber}</span>. The
          secretariat will acknowledge it within five working days.
        </Alert>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={complaint.status} />
        <Badge variant="outline">{humanizeEnum(complaint.category)}</Badge>
        <StatusBadge status={complaint.severity} showIcon={false} />
        <span className="font-mono text-xs text-muted-foreground">
          {complaint.referenceNumber}
        </span>
      </div>

      <PageHeader title={complaint.subject} />

      {isRespondent && !isClosed && (
        <Alert
          variant="warning"
          className="mb-6"
          title="This complaint concerns your agency"
        >
          You have been given the substance of the complaint so you can respond. Set out
          your account below, with any evidence. You have fourteen days from being notified.
        </Alert>
      )}

      <ComplaintDetail complaint={complaint} role={role} />

      {canRespond(role) && !isClosed && (
        <ComplaintResponseForm
          complaintId={complaint.id}
          canPostInternal={false}
          isParty
        />
      )}

      {isClosed && (
        <Alert variant="default" className="mt-6" title="This complaint is closed">
          The record is retained permanently. If a disciplinary action was issued against
          your agency and you wish to appeal it, do so from your{" "}
          <Link href="/portal/compliance" className="font-medium underline underline-offset-2">
            compliance page
          </Link>{" "}
          before the appeal deadline.
        </Alert>
      )}
    </div>
  );
}
