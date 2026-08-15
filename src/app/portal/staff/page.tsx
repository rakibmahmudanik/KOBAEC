import type { Metadata } from "next";
import { Users } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Staff accounts" };
export const dynamic = "force-dynamic";

/** Agency-scoped permissions an owner may grant to staff. */
const STAFF_PERMISSIONS = [
  { key: "view_policies", label: "View policies" },
  { key: "view_announcements", label: "View announcements" },
  { key: "view_documents", label: "Download document library" },
  { key: "post_discussions", label: "Post in discussions" },
  { key: "view_universities", label: "View university database" },
  { key: "view_visa", label: "View visa knowledge centre" },
];

export default async function StaffPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  const staff = await prisma.agencyStaff.findMany({
    where: { agencyId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    include: {
      user: {
        select: {
          name: true,
          email: true,
          phone: true,
          status: true,
          lastLoginAt: true,
        },
      },
    },
  });

  return (
    <>
      <PageHeader
        title="Staff accounts"
        description="Accounts your agency has created for its employees, and what each may access."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Staff" }]}
      />

      <Alert variant="info" className="mb-6" title="Owner responsibilities">
        Staff accounts act on behalf of your agency. Your agency remains responsible for
        their conduct under the Code of Conduct. Staff can never accept policies on the
        agency&apos;s behalf, change the agency profile, or alter association settings —
        those actions are restricted to the owner account.
      </Alert>

      {staff.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No staff accounts yet"
          description="Staff account creation ships with the phase 2 portal update. Until then, contact the secretariat to add an account for an employee."
        />
      ) : (
        <div className="space-y-3">
          {staff.map((member) => (
            <Card key={member.id}>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{member.user.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {member.user.email}
                      {member.user.phone && ` · ${member.user.phone}`}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Added {formatDate(member.createdAt)} · last sign-in{" "}
                      {member.user.lastLoginAt
                        ? formatDate(member.user.lastLoginAt)
                        : "never"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{humanizeEnum(member.role)}</Badge>
                    <StatusBadge status={member.user.status} />
                  </div>
                </div>

                {member.permissions.length > 0 && (
                  <div className="mt-4 border-t border-border pt-3">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Granted access
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {member.permissions.map((permission) => (
                        <li key={permission}>
                          <Badge variant="outline">
                            {STAFF_PERMISSIONS.find((p) => p.key === permission)?.label ??
                              permission}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
