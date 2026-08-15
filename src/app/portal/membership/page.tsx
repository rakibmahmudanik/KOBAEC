import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarClock, Wallet, Download, QrCode } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { getCurrentMembership } from "@/lib/queries/portal";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { StatusBadge, BooleanBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, formatCurrency, humanizeEnum, daysUntil } from "@/lib/utils";
import { APP_URL } from "@/lib/env";

export const metadata: Metadata = { title: "Membership" };
export const dynamic = "force-dynamic";

export default async function MembershipPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  const [membership, history, payments] = await Promise.all([
    getCurrentMembership(agencyId),
    prisma.membership.findMany({
      where: { agencyId, deletedAt: null },
      orderBy: { expiryDate: "desc" },
      select: {
        id: true,
        type: true,
        status: true,
        startDate: true,
        expiryDate: true,
        feePaid: true,
        certificateSerial: true,
      },
    }),
    prisma.payment.findMany({
      where: { agencyId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        referenceNumber: true,
        type: true,
        status: true,
        amount: true,
        currency: true,
        paidAt: true,
        createdAt: true,
      },
    }),
  ]);

  const daysLeft = membership ? daysUntil(membership.expiryDate) : null;
  const verifyUrl = `${APP_URL}/verify?id=${user.agency?.membershipId ?? ""}`;

  return (
    <>
      <PageHeader
        title="Membership"
        description="Your current term, renewal status, fee record and membership certificate."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Membership" }]}
      />

      {typeof daysLeft === "number" && daysLeft <= 60 && daysLeft >= 0 && (
        <Alert
          variant={daysLeft <= 30 ? "warning" : "info"}
          className="mb-6"
          title={`Membership expires in ${daysLeft} days`}
        >
          <p>
            Renew before {formatDate(membership!.expiryDate)}. Renewal requires confirming
            your company details, uploading a current trade licence and settling the
            membership fee.
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link href="/portal/membership/renew">Start renewal</Link>
          </Button>
        </Alert>
      )}

      {typeof daysLeft === "number" && daysLeft < 0 && (
        <Alert variant="destructive" className="mb-6" title="Membership has expired">
          Your membership term ended {formatDate(membership!.expiryDate)}. Contact the
          secretariat to reinstate it.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BadgeCheck className="size-4 text-muted-foreground" aria-hidden="true" />
              Current membership
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!membership ? (
              <EmptyState
                title="No membership term on record"
                description="Contact the KOBAEC secretariat."
                compact
              />
            ) : (
              <dl className="grid gap-5 sm:grid-cols-2">
                <Item label="Membership ID">
                  <span className="font-mono font-semibold">
                    {user.agency?.membershipId ?? "—"}
                  </span>
                </Item>
                <Item label="Membership type">{humanizeEnum(membership.type)}</Item>
                <Item label="Status">
                  <StatusBadge status={membership.status} />
                </Item>
                <Item label="Good standing">
                  <StatusBadge status={user.agency?.standingStatus ?? ""} />
                </Item>
                <Item label="Term start">{formatDate(membership.startDate)}</Item>
                <Item label="Term expires">{formatDate(membership.expiryDate)}</Item>
                <Item label="Fee">
                  {formatCurrency(
                    membership.feeAmount?.toString() ?? null,
                    membership.currency,
                  )}
                </Item>
                <Item label="Fee status">
                  <BooleanBadge
                    value={membership.feePaid}
                    trueLabel="Paid"
                    falseLabel="Outstanding"
                  />
                </Item>
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="size-4 text-muted-foreground" aria-hidden="true" />
              Certificate
            </CardTitle>
          </CardHeader>
          <CardContent>
            {membership?.certificateSerial ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Certificate serial
                </p>
                <p className="mt-0.5 font-mono text-sm font-medium">
                  {membership.certificateSerial}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Issued {formatDate(membership.certificateIssuedAt)}
                </p>
                <Button asChild className="mt-4 w-full">
                  <Link href="/portal/membership/certificate">
                    <Download className="size-4" />
                    Download certificate
                  </Link>
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                A certificate is issued once your membership fee is settled and required
                documents are verified.
              </p>
            )}

            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Public verification link
              </p>
              <p className="mt-1 break-all font-mono text-xs">{verifyUrl}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Share this with students and universities so they can confirm your
                membership independently.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="size-4 text-muted-foreground" aria-hidden="true" />
              Membership history
            </CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <EmptyState title="No membership history" compact />
            ) : (
              <ul className="divide-y divide-border">
                {history.map((term) => (
                  <li key={term.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={term.status} />
                      <span className="text-sm">
                        {formatDate(term.startDate, { month: "short", year: "numeric" })} —{" "}
                        {formatDate(term.expiryDate, { month: "short", year: "numeric" })}
                      </span>
                      <BooleanBadge
                        value={term.feePaid}
                        trueLabel="Fee paid"
                        falseLabel="Fee due"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
              Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <EmptyState
                title="No payments recorded"
                description="Membership fee payments verified by KOBAEC appear here."
                compact
              />
            ) : (
              <ul className="divide-y divide-border">
                {payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {formatCurrency(payment.amount.toString(), payment.currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{payment.referenceNumber}</span> ·{" "}
                        {humanizeEnum(payment.type)} ·{" "}
                        {formatDate(payment.paidAt ?? payment.createdAt)}
                      </p>
                    </div>
                    <StatusBadge status={payment.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}
