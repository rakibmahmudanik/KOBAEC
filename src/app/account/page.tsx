import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, History, ShieldCheck, User } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { isStaffRole, requires2FA } from "@/lib/permissions";
import { TwoFactorPanel } from "@/app/account/two-factor-panel";
import {
  Card,
  Container,
  EmptyState,
  Facts,
  PageHeader,
  StatusBadge,
  buttonClass,
  formatDateTime,
} from "@/components/kit";
import { Badge } from "@/components/ui/badge";
import { BooleanBadge } from "@/components/shared/status-badge";
import { humanizeEnum } from "@/lib/utils";

export const metadata: Metadata = { title: "My account" };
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
    <main id="main" className="min-h-screen bg-surface-muted py-8 lg:py-10">
      <Container className="max-w-3xl space-y-6">
        <PageHeader
          title="My account"
          description="Your sign-in details, security settings and recent account activity."
          actions={
            <Link
              href={home}
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to dashboard
            </Link>
          }
        />

        <TwoFactorPanel
          enabled={account.twoFactorEnabled}
          mandatory={twoFactorRequired}
          remainingBackupCodes={account.backupCodes.length}
        />

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-h3 text-ink">
              <User className="size-4 text-ink-muted" aria-hidden="true" />
              Profile
            </h2>
            <Facts
              items={[
                { label: "Name", value: account.name },
                { label: "Email", value: account.email },
                { label: "Phone", value: account.phone ?? "—" },
                {
                  label: "Role",
                  value: (
                    <Badge variant="secondary">{humanizeEnum(user.systemRole)}</Badge>
                  ),
                },
                {
                  label: "Account status",
                  value: <StatusBadge status={account.status} />,
                },
                ...(user.agency
                  ? [{ label: "Agency", value: user.agency.name }]
                  : []),
              ]}
            />
          </Card>

          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-h3 text-ink">
              <ShieldCheck className="size-4 text-ink-muted" aria-hidden="true" />
              Security
            </h2>
            <Facts
              items={[
                {
                  label: "Two-factor authentication",
                  value: (
                    <BooleanBadge
                      value={account.twoFactorEnabled}
                      trueLabel="Enabled"
                      falseLabel="Not enabled"
                    />
                  ),
                },
                {
                  label: "Last sign-in",
                  value: account.lastLoginAt ? formatDateTime(account.lastLoginAt) : "—",
                },
                {
                  label: "Account created",
                  value: formatDateTime(account.createdAt),
                },
              ]}
            />
            <p className="border-t border-border pt-3 text-caption text-ink-muted">
              To change your password, sign out and use the &ldquo;Forgot password&rdquo;
              link. Reset links are single-use and expire after one hour.
            </p>
          </Card>
        </div>

        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-h3 text-ink">
            <History className="size-4 text-ink-muted" aria-hidden="true" />
            Recent sign-in activity
          </h2>

          {loginHistory.length === 0 ? (
            <EmptyState title="No sign-in history recorded" />
          ) : (
            <ul className="divide-y divide-border">
              {loginHistory.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center gap-3 py-2.5 text-small first:pt-0 last:pb-0"
                >
                  <BooleanBadge
                    value={entry.successful}
                    trueLabel="Success"
                    falseLabel="Failed"
                  />
                  <span className="font-mono text-caption text-ink-muted">
                    {entry.ipAddress ?? "unknown IP"}
                  </span>
                  {entry.failReason && (
                    <span className="text-caption text-ink-muted">
                      {humanizeEnum(entry.failReason)}
                    </span>
                  )}
                  <span className="ml-auto text-caption text-ink-muted">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Container>
    </main>
  );
}
