import type { Metadata } from "next";
import { UserCog, ShieldCheck } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { ROLE_BASELINE } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Executive committee" };
export const dynamic = "force-dynamic";

export default async function ExecutiveAdminPage() {
  await requirePermission("executive.manage");

  const positions = await prisma.executivePosition.findMany({
    where: { deletedAt: null },
    orderBy: [{ isActive: "desc" }, { displayOrder: "asc" }],
    include: {
      user: { select: { id: true, name: true, email: true, status: true, twoFactorEnabled: true } },
      permissionGrants: { include: { permission: true } },
    },
  });

  const active = positions.filter((p) => p.isActive);
  const past = positions.filter((p) => !p.isActive);

  return (
    <>
      <PageHeader
        title="Executive committee"
        description="Committee seats, their terms, and the permissions attached to each position."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Executive committee" }]}
      />

      <Alert variant="info" className="mb-6" title="How executive permissions work">
        Every executive holds the baseline permissions for the EXECUTIVE role (
        {ROLE_BASELINE.EXECUTIVE.length} permissions). Grants attached to a position are
        added on top; an explicit deny on a position or an individual account always wins
        over an allow.
      </Alert>

      {active.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title="No active committee members"
          description="Executive positions are seeded during setup and managed by the super admin."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {active.map((position) => (
            <Card key={position.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <UserCog className="size-4 text-muted-foreground" aria-hidden="true" />
                  {position.title ?? humanizeEnum(position.position)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-medium">{position.user.name}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{position.user.email}</p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusBadge status={position.user.status} />
                  <Badge variant={position.user.twoFactorEnabled ? "success" : "warning"}>
                    <ShieldCheck className="size-3" aria-hidden="true" />
                    {position.user.twoFactorEnabled ? "2FA on" : "2FA not enabled"}
                  </Badge>
                </div>

                <p className="mt-3 text-xs text-muted-foreground">
                  Term from {formatDate(position.termStart, { month: "long", year: "numeric" })}
                  {position.termEnd
                    ? ` to ${formatDate(position.termEnd, { month: "long", year: "numeric" })}`
                    : " — current"}
                </p>

                {position.permissionGrants.length > 0 && (
                  <div className="mt-4 border-t border-border pt-3">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Additional permissions
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {position.permissionGrants.map((grant) => (
                        <li key={grant.id}>
                          <Badge variant={grant.granted ? "outline" : "danger"}>
                            {grant.granted ? "" : "Denied: "}
                            {grant.permission.label}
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

      {past.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Past committee members
          </h2>
          <Card>
            <CardContent className="p-2">
              <ul className="divide-y divide-border">
                {past.map((position) => (
                  <li
                    key={position.id}
                    className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{position.user.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {humanizeEnum(position.position)}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(position.termStart, { year: "numeric" })} —{" "}
                      {position.termEnd ? formatDate(position.termEnd, { year: "numeric" }) : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </>
  );
}
