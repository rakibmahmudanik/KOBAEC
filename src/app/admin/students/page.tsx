import type { Metadata } from "next";
import Link from "next/link";
import { Users, AlertTriangle, Building2, ShieldCheck } from "lucide-react";

import { requirePermission } from "@/lib/session";
import {
  listDuplicateConflicts,
  studentRegistrationStats,
  isStudentRegistrationEnabled,
} from "@/actions/students";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatsCard } from "@/components/shared/stats-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PhaseStub } from "@/components/shared/phase-stub";
import { ResolveConflictPanel } from "@/app/admin/students/resolve-panel";
import { formatDate, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Student register" };
export const dynamic = "force-dynamic";

export default async function AdminStudentsPage() {
  await requirePermission("members.view");

  if (!(await isStudentRegistrationEnabled())) {
    return (
      <PhaseStub
        title="Student register"
        phase={4}
        description="A shared register that detects the same student being processed by two member agencies at once — the root of most poaching and transfer disputes."
        capabilities={[
          "Members register students by passport number; the register matches on it",
          "A duplicate warns the second agency without revealing the first — client lists stay confidential",
          "The secretariat is the only party that sees both sides of a conflict",
          "Conflicts are resolved with a recorded, audited decision",
          "Switch it on in Settings → Notifications → Student registration module",
        ]}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Students" }]}
        readyNow={{ label: "Open settings", href: "/admin/settings" }}
      />
    );
  }

  const [conflicts, stats] = await Promise.all([
    listDuplicateConflicts(),
    studentRegistrationStats(),
  ]);

  return (
    <>
      <PageHeader
        title="Student register"
        description="Duplicate registration conflicts and register statistics. The secretariat is the only party that can see both sides of a conflict."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Students" }]}
      />

      <Alert variant="info" className="mb-6" title="Confidentiality">
        <span className="flex items-start gap-1.5">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Member agencies never see each other&apos;s registrations. A duplicate check tells
          the enquiring agency only that a prior registration exists. Naming the holding
          agency would turn this register into a competitor-intelligence tool, so the
          member-facing response deliberately does not.
        </span>
      </Alert>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard label="Students on register" value={stats.totalStudents} icon={Users} />
        <StatsCard label="Registrations" value={stats.totalRegistrations} icon={Users} />
        <StatsCard
          label="Flagged duplicates"
          value={stats.flagged}
          icon={AlertTriangle}
          tone={stats.flagged > 0 ? "danger" : "default"}
        />
        <StatsCard label="Open conflicts" value={conflicts.length} icon={AlertTriangle} />
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Duplicate conflicts ({conflicts.length})
        </h2>

        {conflicts.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No open conflicts"
            description="When two agencies register the same passport number, the case appears here for the secretariat to mediate."
          />
        ) : (
          <ul className="space-y-4">
            {conflicts.map((student) => (
              <li key={student.id}>
                <Card className="border-amber-200 dark:border-amber-900">
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2">
                      <AlertTriangle
                        className="size-4 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      {student.fullName}
                      <span className="font-mono text-sm font-normal text-muted-foreground">
                        {student.passportNumber}
                      </span>
                      <Badge variant="danger">
                        {student.registrations.length} agencies
                      </Badge>
                    </CardTitle>
                    {(student.phone || student.email) && (
                      <p className="text-sm text-muted-foreground">
                        {[student.phone, student.email].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent>
                    <ol className="space-y-3">
                      {student.registrations.map((registration, index) => (
                        <li
                          key={registration.id}
                          className="rounded-lg border border-border p-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Order matters: the earlier registration is the
                                stronger claim under the Student Transfer Policy. */}
                            <Badge variant={index === 0 ? "info" : "neutral"}>
                              {index === 0 ? "First registered" : `Registration ${index + 1}`}
                            </Badge>
                            <Link
                              href={`/admin/members/${registration.agency.id}`}
                              className="flex items-center gap-1.5 text-sm font-medium hover:text-primary hover:underline"
                            >
                              <Building2 className="size-3.5" aria-hidden="true" />
                              {registration.agency.name}
                            </Link>
                            <span className="font-mono text-xs text-muted-foreground">
                              {registration.agency.membershipId}
                            </span>
                            <span className="ml-auto text-xs text-muted-foreground">
                              {formatDate(registration.registrationDate)} (
                              {relativeTime(registration.registrationDate)})
                            </span>
                          </div>

                          <p className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                            {registration.universityName && (
                              <span>{registration.universityName}</span>
                            )}
                            {registration.programName && (
                              <span>· {registration.programName}</span>
                            )}
                            {registration.intake && <span>· {registration.intake}</span>}
                            {registration.registeredBy && (
                              <span>· by {registration.registeredBy.name}</span>
                            )}
                          </p>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-4 border-t border-border pt-4">
                      <ResolveConflictPanel
                        studentId={student.id}
                        studentName={student.fullName}
                      />
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {stats.topAgencies.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Registrations by agency
          </h2>
          <Card>
            <CardContent className="p-2">
              <ul className="divide-y divide-border">
                {stats.topAgencies.map((row) =>
                  row.agency ? (
                    <li key={row.agency.id}>
                      <Link
                        href={`/admin/members/${row.agency.id}`}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">
                            {row.agency.name}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {row.agency.membershipId}
                          </span>
                        </span>
                        <Badge variant="neutral">{row.count}</Badge>
                      </Link>
                    </li>
                  ) : null,
                )}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </>
  );
}
