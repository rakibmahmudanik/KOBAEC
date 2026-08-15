import type { Metadata } from "next";
import Link from "next/link";
import { AlertOctagon, Plus, ArrowRight } from "lucide-react";

import { requireAuth } from "@/lib/session";
import { listComplaintsForUser } from "@/actions/complaints";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Complaints" };
export const dynamic = "force-dynamic";

export default async function PortalComplaintsPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  const complaints = await listComplaintsForUser(user);

  const filed = complaints.filter((c) => c.complainantAgencyId === agencyId);
  const against = complaints.filter((c) => c.respondentAgencyId === agencyId);

  const openAgainst = against.filter(
    (c) => !["RESOLVED", "CLOSED", "DISMISSED"].includes(c.status),
  );

  return (
    <>
      <PageHeader
        title="Complaints"
        description="Complaints your agency has filed, and any filed against it. Handled under the published Complaint Policy."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Complaints" }]}
        actions={
          user.permissions.has("complaints.submit") ? (
            <Button asChild>
              <Link href="/portal/complaints/new">
                <Plus className="size-4" />
                File a complaint
              </Link>
            </Button>
          ) : undefined
        }
      />

      {openAgainst.length > 0 && (
        <Alert
          variant="warning"
          className="mb-6"
          title={`${openAgainst.length} open ${openAgainst.length === 1 ? "complaint" : "complaints"} against your agency`}
        >
          You have fourteen days from being given the substance of a complaint to respond.
          Failing to cooperate with an investigation is itself a breach of the Code of
          Conduct.
        </Alert>
      )}

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Against your agency ({against.length})
        </h2>

        {against.length === 0 ? (
          <EmptyState
            icon={AlertOctagon}
            title="No complaints against your agency"
            description="Complaints filed about your agency would appear here, with the substance and your right of response."
            compact
          />
        ) : (
          <ul className="space-y-3">
            {against.map((complaint) => (
              <li key={complaint.id}>
                <ComplaintRow complaint={complaint} perspective="RESPONDENT" />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Filed by your agency ({filed.length})
        </h2>

        {filed.length === 0 ? (
          <EmptyState
            icon={AlertOctagon}
            title="You have not filed any complaints"
            description="If another member agency has breached KOBAEC standards, file a complaint with evidence and the secretariat will investigate."
            action={
              user.permissions.has("complaints.submit") ? (
                <Button asChild size="sm">
                  <Link href="/portal/complaints/new">File a complaint</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="space-y-3">
            {filed.map((complaint) => (
              <li key={complaint.id}>
                <ComplaintRow complaint={complaint} perspective="COMPLAINANT" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function ComplaintRow({
  complaint,
  perspective,
}: {
  complaint: Awaited<ReturnType<typeof listComplaintsForUser>>[number];
  perspective: "COMPLAINANT" | "RESPONDENT";
}) {
  // A respondent sees who complained; a complainant sees who they complained
  // about. Neither view exposes an unrelated third party.
  const counterparty =
    perspective === "COMPLAINANT"
      ? (complaint.respondentAgency?.name ?? complaint.respondentName ?? "Unnamed party")
      : (complaint.complainantAgency?.name ?? "KOBAEC");

  return (
    <Link href={`/portal/complaints/${complaint.id}`} className="group block">
      <Card className="transition-shadow group-hover:shadow-md">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={complaint.status} />
            <Badge variant="outline">{humanizeEnum(complaint.category)}</Badge>
            <StatusBadge status={complaint.severity} showIcon={false} />
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              {complaint.referenceNumber}
            </span>
          </div>

          <h3 className="mt-2 font-medium group-hover:text-primary">{complaint.subject}</h3>

          <p className="mt-1 text-sm text-muted-foreground">
            {perspective === "COMPLAINANT" ? "Against" : "Filed by"}{" "}
            <span className="font-medium text-foreground">{counterparty}</span> ·{" "}
            {formatDate(complaint.createdAt)} ({relativeTime(complaint.createdAt)})
          </p>

          <p className="mt-2 flex items-center gap-3 border-t border-border pt-2 text-xs text-muted-foreground">
            <span>{complaint._count.updates} updates</span>
            <span>{complaint._count.evidence} evidence files</span>
            <span className="ml-auto flex items-center gap-1 font-medium text-primary">
              Open <ArrowRight className="size-3" aria-hidden="true" />
            </span>
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
