import type { Metadata } from "next";
import Link from "next/link";
import { AlertOctagon, Clock, ShieldAlert } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { listComplaintsForUser } from "@/actions/complaints";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatsCard } from "@/components/shared/stats-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect, FilterBar } from "@/components/shared/filter-bar";
import { formatDate, humanizeEnum, relativeTime, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Complaints" };
export const dynamic = "force-dynamic";

const OPEN_STATES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "EVIDENCE_REQUESTED",
  "INVESTIGATION",
  "HEARING",
  "DECISION_PENDING",
];

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string; severity?: string }>;
}) {
  const user = await requirePermission("complaints.view.all");
  const params = await searchParams;

  const complaints = await listComplaintsForUser(user, {
    status: params.status,
    category: params.category,
  });

  const filtered = params.severity
    ? complaints.filter((c) => c.severity === params.severity)
    : complaints;

  const open = complaints.filter((c) => OPEN_STATES.includes(c.status));
  const unassigned = open.filter((c) => !c.assignedToId);
  const critical = open.filter((c) => c.severity === "CRITICAL");
  const awaitingAck = complaints.filter((c) => c.status === "SUBMITTED");

  return (
    <>
      <PageHeader
        title="Complaints"
        description="Complaints against member agencies, handled under the published Complaint Policy."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Complaints" }]}
      />

      <Alert variant="info" className="mb-6" title="Confidential by default">
        Complaint detail, evidence and internal notes are restricted to the parties and the
        handling team. Every evidence download is recorded against your account.
      </Alert>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Open complaints"
          value={open.length}
          icon={AlertOctagon}
          tone={open.length > 0 ? "warning" : "default"}
        />
        <StatsCard
          label="Awaiting acknowledgement"
          value={awaitingAck.length}
          icon={Clock}
          tone={awaitingAck.length > 0 ? "danger" : "default"}
          hint="Five working days"
        />
        <StatsCard
          label="Unassigned"
          value={unassigned.length}
          icon={AlertOctagon}
          tone={unassigned.length > 0 ? "warning" : "default"}
        />
        <StatsCard
          label="Critical severity"
          value={critical.length}
          icon={ShieldAlert}
          tone={critical.length > 0 ? "danger" : "default"}
        />
      </div>

      <FilterBar>
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "SUBMITTED", label: "Submitted" },
            { value: "UNDER_REVIEW", label: "Under review" },
            { value: "EVIDENCE_REQUESTED", label: "Evidence requested" },
            { value: "INVESTIGATION", label: "Investigation" },
            { value: "HEARING", label: "Hearing" },
            { value: "DECISION_PENDING", label: "Decision pending" },
            { value: "RESOLVED", label: "Resolved" },
            { value: "DISMISSED", label: "Dismissed" },
            { value: "CLOSED", label: "Closed" },
          ]}
        />
        <FilterSelect
          paramName="severity"
          label="Severity"
          allLabel="All severities"
          options={[
            { value: "CRITICAL", label: "Critical" },
            { value: "HIGH", label: "High" },
            { value: "MEDIUM", label: "Medium" },
            { value: "LOW", label: "Low" },
          ]}
        />
        <FilterSelect
          paramName="category"
          label="Category"
          allLabel="All categories"
          options={[
            { value: "DOCUMENT_FRAUD", label: "Document fraud" },
            { value: "STUDENT_POACHING", label: "Student poaching" },
            { value: "PAYMENT_DISPUTE", label: "Payment dispute" },
            { value: "FALSE_ADVERTISEMENT", label: "False advertisement" },
            { value: "MEMBER_MISCONDUCT", label: "Member misconduct" },
            { value: "POLICY_VIOLATION", label: "Policy violation" },
            { value: "STUDENT_TRANSFER_ISSUE", label: "Student transfer issue" },
            { value: "UNIVERSITY_ISSUE", label: "University issue" },
            { value: "OTHER", label: "Other" },
          ]}
        />
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState
          icon={AlertOctagon}
          title="No complaints match those filters"
          description="Complaints filed by member agencies appear here for review."
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((complaint) => {
            const ackDeadline = new Date(complaint.createdAt);
            ackDeadline.setDate(ackDeadline.getDate() + 7);
            const ackDays = daysUntil(ackDeadline);
            const ackOverdue = complaint.status === "SUBMITTED" && (ackDays ?? 0) < 0;

            return (
              <li key={complaint.id}>
                <Link href={`/admin/complaints/${complaint.id}`} className="group block">
                  <Card
                    className={
                      complaint.severity === "CRITICAL" && OPEN_STATES.includes(complaint.status)
                        ? "border-red-200 transition-shadow group-hover:shadow-md dark:border-red-900"
                        : "transition-shadow group-hover:shadow-md"
                    }
                  >
                    <CardContent className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={complaint.status} />
                        <StatusBadge status={complaint.severity} showIcon={false} />
                        <Badge variant="outline">{humanizeEnum(complaint.category)}</Badge>
                        {!complaint.assignedToId && OPEN_STATES.includes(complaint.status) && (
                          <Badge variant="warning">Unassigned</Badge>
                        )}
                        {ackOverdue && (
                          <Badge variant="danger">Acknowledgement overdue</Badge>
                        )}
                        <span className="ml-auto font-mono text-xs text-muted-foreground">
                          {complaint.referenceNumber}
                        </span>
                      </div>

                      <h3 className="mt-2 font-medium group-hover:text-primary">
                        {complaint.subject}
                      </h3>

                      <p className="mt-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {complaint.complainantAgency?.name ?? "KOBAEC"}
                        </span>{" "}
                        against{" "}
                        <span className="font-medium text-foreground">
                          {complaint.respondentAgency?.name ??
                            complaint.respondentName ??
                            "unnamed party"}
                        </span>
                      </p>

                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                        <span>Filed {formatDate(complaint.createdAt)}</span>
                        <span>({relativeTime(complaint.createdAt)})</span>
                        <span>· {complaint._count.updates} updates</span>
                        <span>· {complaint._count.evidence} evidence files</span>
                        {complaint.assignedTo && (
                          <span className="ml-auto font-medium text-foreground">
                            {complaint.assignedTo.name}
                          </span>
                        )}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
