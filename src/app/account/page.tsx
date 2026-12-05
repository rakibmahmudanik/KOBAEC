import type { Metadata } from "next";
import { User, ShieldCheck, History } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { isStaffRole, requires2FA } from "@/lib/permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { TwoFactorPanel } from "@/app/account/two-factor-panel";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime, humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireAuth();

  const [account, loginHistory] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        email: true,
        name: true,
        phone: true,
        status: true,
        twoFactorEnabled: true,
        backupCodes: true,
        lastLoginAt: true,
        createdAt: true,
      },
    }),
    prisma.loginHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  if (!account) return null;

  const home = isStaffRole(user.systemRole) ? "/admin" : "/portal";
  const twoFactorRequired = requires2FA(user.systemRole);

  return (
    <div className="mx-auto max-w-3xl p-4 lg:p-8">
      <PageHeader
        title="My account"
        description="Your sign-in details, security settings and recent account activity."
        breadcrumbs={[{ label: "Dashboard", href: home }, { label: "Account" }]}
      />

      <div className="mb-6">
        <TwoFactorPanel
          enabled={account.twoFactorEnabled}
          mandatory={twoFactorRequired}
          remainingBackupCodes={account.backupCodes.length}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="size-4 text-muted-foreground" aria-hidden="true" />
              Profile
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <Row label="Name" value={account.name} />
              <Row label="Email" value={account.email} />
              <Row label="Phone" value={account.phone ?? "—"} />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Role</dt>
                <dd>
                  <Badge variant="secondary">{humanizeEnum(user.systemRole)}</Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Account status</dt>
                <dd>
                  <StatusBadge status={account.status} />
                </dd>
              </div>
              {user.agency && <Row label="Agency" value={user.agency.name} />}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />
              Security
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Two-factor authentication</dt>
                <dd>
                  <BooleanBadge
                    value={account.twoFactorEnabled}
                    trueLabel="Enabled"
                    falseLabel="Not enabled"
                  />
                </dd>
              </div>
              <Row
                label="Last sign-in"
                value={account.lastLoginAt ? formatDateTime(account.lastLoginAt) : "—"}
              />
              <Row label="Account created" value={formatDateTime(account.createdAt)} />
            </dl>

            <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
              To change your password, sign out and use the &ldquo;Forgot password&rdquo;
              link. Reset links are single-use and expire after one hour.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" aria-hidden="true" />
            Recent sign-in activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loginHistory.length === 0 ? (
            <EmptyState title="No sign-in history recorded" compact />
          ) : (
            <ul className="divide-y divide-border">
              {loginHistory.map((entry) => (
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
    </div>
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
