import type { Metadata } from "next";
import Link from "next/link";
import { Users, Plus, AlertTriangle, ShieldCheck } from "lucide-react";

import { requireAuth } from "@/lib/session";
import {
  listOwnRegistrations,
  isStudentRegistrationEnabled,
} from "@/actions/students";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { PhaseStub } from "@/components/shared/phase-stub";
import { formatDate, maskIdentifier, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Student registrations" };
export const dynamic = "force-dynamic";

export default async function PortalStudentsPage() {
  await requireAuth();
  const enabled = await isStudentRegistrationEnabled();

  // The module ships switched off. Until KOBAEC turns it on, say so plainly
  // rather than showing an empty list that looks broken.
  if (!enabled) {
    return (
      <PhaseStub
        title="Student registration"
        phase={4}
        description="A shared register that lets KOBAEC detect the same student being processed by two member agencies at once."
        capabilities={[
          "Register a student against your agency by passport number",
          "Immediate warning if the passport is already registered elsewhere — without revealing which agency",
          "Track university, programme and intake against each registration",
          "KOBAEC mediates conflicts; neither agency sees the other's client list",
        ]}
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Students" }]}
        readyNow={{ label: "Read the Student Transfer Policy", href: "/portal/policies" }}
      />
    );
  }

  const registrations = await listOwnRegistrations();
  const flagged = registrations.filter((r) => r.duplicateFlagged);

  return (
    <>
      <PageHeader
        title="Student registrations"
        description="Students registered by your agency. Registration establishes a dated record of representation."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Students" }]}
        actions={
          <Button asChild>
            <Link href="/portal/students/new">
              <Plus className="size-4" />
              Register a student
            </Link>
          </Button>
        }
      />

      <Alert variant="info" className="mb-6" title="What other agencies can see">
        <span className="flex items-start gap-1.5">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Nothing. No other member agency can see your student list, or learn that a
          student they check is registered to you specifically. A duplicate check tells the
          other agency only that a prior registration exists, and directs them to KOBAEC.
        </span>
      </Alert>

      {flagged.length > 0 && (
        <Alert
          variant="warning"
          className="mb-6"
          title={`${flagged.length} ${flagged.length === 1 ? "registration is" : "registrations are"} flagged as a possible duplicate`}
        >
          Another KOBAEC member may already be representing these students. Contact the
          secretariat before proceeding — the Student Transfer Policy requires a written
          handover and fourteen days&apos; notice before a transfer.
        </Alert>
      )}

      {registrations.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students registered"
          description="Registering a student creates a dated record of your representation — the evidence that settles a poaching dispute."
          action={
            <Button asChild size="sm">
              <Link href="/portal/students/new">Register a student</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {registrations.map((registration) => (
            <li key={registration.id}>
              <Card
                className={
                  registration.duplicateFlagged
                    ? "border-amber-200 dark:border-amber-900"
                    : undefined
                }
              >
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{registration.status}</Badge>
                    {registration.duplicateFlagged && (
                      <Badge variant="warning">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        Possible duplicate
                      </Badge>
                    )}
                    <span className="ml-auto text-xs text-muted-foreground">
                      Registered {formatDate(registration.registrationDate)} (
                      {relativeTime(registration.registrationDate)})
                    </span>
                  </div>

                  <h3 className="mt-2 font-medium">{registration.student.fullName}</h3>

                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                    {/* Masked in the list; the full number is on the detail view. */}
                    {maskIdentifier(registration.student.passportNumber)}
                  </p>

                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-3 text-xs">
                    {registration.universityName && (
                      <Detail label="University" value={registration.universityName} />
                    )}
                    {registration.programName && (
                      <Detail label="Programme" value={registration.programName} />
                    )}
                    {registration.intake && (
                      <Detail label="Intake" value={registration.intake} />
                    )}
                    <Detail label="Registered by" value={registration.registeredBy?.name ?? "—"} />
                  </dl>

                  {registration.notes && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {registration.notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
