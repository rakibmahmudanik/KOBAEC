import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, Building2, History, KeyRound } from "lucide-react";

import { requirePermission } from "@/lib/session";
import { userPermissionDetail } from "@/actions/admin-users";
import { requires2FA } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { UserControls } from "@/app/admin/users/[id]/user-controls";
import { PermissionMatrix } from "@/app/admin/users/[id]/permission-matrix";
import { formatDateTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "User" };
export const dynamic = "force-dynamic";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requirePermission("users.view");
  const { id } = await params;

  const detail = await userPermissionDetail(id);
  if (!detail) notFound();

  const { user, rows } = detail;
  const twoFactorRequired = requires2FA(user.systemRole);

  return (
    <>
      <Link
        href="/admin/users"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Users & roles
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{humanizeEnum(user.systemRole)}</Badge>
        <StatusBadge status={user.status} />
        <Badge variant={user.twoFactorEnabled ? "success" : twoFactorRequired ? "danger" : "neutral"}>
          <ShieldCheck className="size-3" aria-hidden="true" />
          {user.twoFactorEnabled ? "2FA enabled" : twoFactorRequired ? "2FA required" : "2FA optional"}
        </Badge>
      </div>

      <PageHeader title={user.name} description={user.email} />

      {twoFactorRequired && !user.twoFactorEnabled && (
        <Alert variant="warning" className="mb-6" title="Two-factor not enabled">
          This role can read member records and take binding administrative actions. Ask
          them to enrol at /account. A super admin can reset it if they lose their device.
        </Alert>
      )}

      {user.agency && (
        <Alert variant="info" className="mb-6" title="Linked to a member agency">
          <span className="flex flex-wrap items-center gap-1.5">
            <Building2 className="size-3.5" aria-hidden="true" />
            <Link
              href={`/admin/members/${user.agency.id}`}
              className="font-medium underline underline-offset-2"
            >
              {user.agency.name}
            </Link>
            <span className="font-mono text-xs">{user.agency.membershipId}</span>
          </span>
        </Alert>
      )}

      <Tabs defaultValue="account">
        <TabsList>
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="activity">Sign-in history</TabsTrigger>
        </TabsList>

        <TabsContent value="account">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3 text-sm">
                  <Row label="Name" value={user.name} />
                  <Row label="Email" value={user.email} />
                  <Row label="Phone" value={user.phone ?? "—"} />
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Role</dt>
                    <dd>
                      <Badge variant="secondary">{humanizeEnum(user.systemRole)}</Badge>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Status</dt>
                    <dd>
                      <StatusBadge status={user.status} />
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Two-factor</dt>
                    <dd>
                      <BooleanBadge
                        value={user.twoFactorEnabled}
                        trueLabel="Enabled"
                        falseLabel="Not enabled"
                      />
                    </dd>
                  </div>
                  <Row
                    label="Email verified"
                    value={user.emailVerified ? formatDateTime(user.emailVerified) : "No"}
                  />
                  <Row
                    label="Last sign-in"
                    value={user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}
                  />
                  <Row label="Created" value={formatDateTime(user.createdAt)} />
                  {user.executivePositions.length > 0 && (
                    <Row
                      label="Committee seat"
                      value={user.executivePositions
                        .map((p) => p.title ?? humanizeEnum(p.position))
                        .join(", ")}
                    />
                  )}
                </dl>
              </CardContent>
            </Card>

            <UserControls
              userId={user.id}
              userName={user.name}
              currentRole={user.systemRole}
              currentStatus={user.status}
              isSelf={user.id === actor.id}
              canAssignRoles={actor.permissions.has("roles.assign")}
              canManageUsers={actor.permissions.has("users.manage")}
              actorIsSuperAdmin={actor.systemRole === "SUPER_ADMIN"}
              twoFactorEnabled={user.twoFactorEnabled}
              hasAgency={Boolean(user.agencyId)}
            />
          </div>
        </TabsContent>

        <TabsContent value="permissions">
          {user.systemRole === "SUPER_ADMIN" ? (
            <Card>
              <CardContent className="p-6">
                <Alert variant="info" title="Super admin holds every permission">
                  This cannot be restricted — it is the account of last resort. To limit
                  what someone can do, change their role instead.
                </Alert>
              </CardContent>
            </Card>
          ) : (
            <PermissionMatrix
              userId={user.id}
              rows={rows}
              canEdit={actor.permissions.has("permissions.manage")}
            />
          )}
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-muted-foreground" aria-hidden="true" />
                Recent sign-ins
              </CardTitle>
            </CardHeader>
            <CardContent>
              {user.loginHistory.length === 0 ? (
                <EmptyState icon={KeyRound} title="No sign-in history" compact />
              ) : (
                <ul className="divide-y divide-border">
                  {user.loginHistory.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                    >
                      <BooleanBadge
                        value={entry.successful}
                        trueLabel="Success"
                        falseLabel="Failed"
                      />
                      <span className="font-mono text-xs text-muted-foreground">
                        {entry.ipAddress ?? "unknown IP"}
                      </span>
                      {entry.failReason && (
                        <span className="text-xs text-muted-foreground">
                          {humanizeEnum(entry.failReason)}
                        </span>
                      )}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
