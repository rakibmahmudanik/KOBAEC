import type { Metadata } from "next";
import { UserCog, ShieldCheck } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { eligibleOfficers } from "@/actions/executive";
import { ROLE_BASELINE } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { CommitteeManager, type Seat } from "@/app/admin/executive/committee-manager";
import { formatDate, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "Executive committee" };
export const dynamic = "force-dynamic";

export default async function ExecutiveAdminPage() {
  const user = await requirePermission("executive.manage");

  const [positions, officers] = await Promise.all([
    prisma.executivePosition.findMany({
      where: { deletedAt: null },
      orderBy: [{ isActive: "desc" }, { displayOrder: "asc" }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            twoFactorEnabled: true,
          },
        },
        permissionGrants: { include: { permission: true } },
      },
    }),
    eligibleOfficers(),
  ]);

  const active = positions.filter((p) => p.isActive);
  const past = positions.filter((p) => !p.isActive);

  const seats: Seat[] = active.map((p) => ({
    id: p.id,
    position: p.position,
    title: p.title,
    userId: p.user.id,
    userName: p.user.name,
    termStart: p.termStart.toISOString().slice(0, 10),
    termEnd: p.termEnd ? p.termEnd.toISOString().slice(0, 10) : null,
    displayOrder: p.displayOrder,
    bio: p.bio,
    photoUrl: p.photoUrl,
    publicEmail: p.publicEmail,
    publicPhone: p.publicPhone,
  }));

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

      <CommitteeManager
        seats={seats}
        officers={officers}
        canManagePermissions={user.permissions.has("permissions.manage")}
      />

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Current committee ({active.length})
        </h2>

        {active.length === 0 ? (
          <EmptyState
            icon={UserCog}
            title="No active committee members"
            description="Appoint officers using the button above. Only KOBAEC staff accounts are eligible."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {active.map((position) => (
              <Card key={position.id}>
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {position.title ?? humanizeEnum(position.position)}
                    </Badge>
                    <StatusBadge status={position.user.status} />
                    <Badge variant={position.user.twoFactorEnabled ? "success" : "warning"}>
                      <ShieldCheck className="size-3" aria-hidden="true" />
                      {position.user.twoFactorEnabled ? "2FA on" : "2FA not enabled"}
                    </Badge>
                  </div>

                  <p className="mt-2 font-medium">{position.user.name}</p>
                  <p className="text-sm text-muted-foreground">{position.user.email}</p>

                  {position.bio && (
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {position.bio}
                    </p>
                  )}

                  <p className="mt-3 text-xs text-muted-foreground">
                    Term from {formatDate(position.termStart, { month: "long", year: "numeric" })}
                    {position.termEnd
                      ? ` to ${formatDate(position.termEnd, { month: "long", year: "numeric" })}`
                      : " — current"}
                  </p>

                  {position.permissionGrants.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                      {position.permissionGrants.map((grant) => (
                        <li key={grant.id}>
                          <Badge variant={grant.granted ? "outline" : "danger"}>
                            {grant.granted ? "" : "Denied: "}
                            {grant.permission.label}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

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
                      {position.termEnd
                        ? formatDate(position.termEnd, { year: "numeric" })
                        : "—"}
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
