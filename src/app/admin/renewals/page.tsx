import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Download, Wallet } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { RenewalReviewPanel } from "@/app/admin/renewals/review-panel";
import { formatDate, formatCurrency, humanizeEnum, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Renewals" };
export const dynamic = "force-dynamic";

export default async function AdminRenewalsPage() {
  const user = await requirePermission("payments.view");
  const canApprove = user.permissions.has("membership.renewal.approve");

  const in60Days = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

  const [pending, dueSoon] = await Promise.all([
    prisma.membership.findMany({
      where: { deletedAt: null, status: "RENEWAL_PENDING" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        startDate: true,
        expiryDate: true,
        feeAmount: true,
        currency: true,
        type: true,
        notes: true,
        createdAt: true,
        agency: {
          select: { id: true, name: true, membershipId: true, city: true },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            referenceNumber: true,
            method: true,
            transactionRef: true,
            paidAt: true,
            amount: true,
            currency: true,
            status: true,
            receiptFileKey: true,
          },
        },
      },
    }),
    prisma.membership.findMany({
      where: {
        deletedAt: null,
        status: { in: ["ACTIVE", "RENEWAL_DUE"] },
        expiryDate: { gte: new Date(), lte: in60Days },
      },
      orderBy: { expiryDate: "asc" },
      select: {
        id: true,
        expiryDate: true,
        status: true,
        feePaid: true,
        agency: { select: { id: true, name: true, membershipId: true } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Membership renewals"
        description="Renewals awaiting verification, and memberships approaching expiry."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Renewals" }]}
      />

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Awaiting verification ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No renewals awaiting verification"
            description="Submitted renewals appear here with their payment details for checking."
          />
        ) : (
          <ul className="space-y-4">
            {pending.map((renewal) => {
              const payment = renewal.payments[0];

              return (
                <li key={renewal.id}>
                  <Card>
                    <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                      <div className="min-w-0">
                        <CardTitle>
                          <Link
                            href={`/admin/members/${renewal.agency.id}`}
                            className="hover:text-primary hover:underline"
                          >
                            {renewal.agency.name}
                          </Link>
                        </CardTitle>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          <span className="font-mono">{renewal.agency.membershipId}</span>{" "}
                          · {renewal.agency.city} · submitted{" "}
                          {formatDate(renewal.createdAt)}
                        </p>
                      </div>
                      <Badge variant="warning">{humanizeEnum(renewal.type)}</Badge>
                    </CardHeader>

                    <CardContent>
                      <dl className="grid gap-4 sm:grid-cols-3">
                        <Detail
                          label="New term"
                          value={`${formatDate(renewal.startDate)} — ${formatDate(renewal.expiryDate)}`}
                        />
                        <Detail
                          label="Fee"
                          value={formatCurrency(
                            renewal.feeAmount?.toString() ?? null,
                            renewal.currency,
                          )}
                        />
                        <Detail
                          label="Payment reference"
                          value={payment?.referenceNumber ?? "—"}
                          mono
                        />
                        <Detail label="Method" value={payment?.method ?? "—"} />
                        <Detail
                          label="Transaction reference"
                          value={payment?.transactionRef ?? "—"}
                          mono
                        />
                        <Detail
                          label="Date paid"
                          value={payment?.paidAt ? formatDate(payment.paidAt) : "—"}
                        />
                      </dl>

                      {renewal.notes && (
                        <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                          <span className="font-medium">Member note: </span>
                          {renewal.notes}
                        </p>
                      )}

                      {payment?.receiptFileKey && (
                        <Button asChild variant="outline" size="sm" className="mt-4">
                          <a
                            href={`/api/files/${payment.receiptFileKey}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Download className="size-3.5" />
                            View payment receipt
                          </a>
                        </Button>
                      )}

                      {canApprove ? (
                        <div className="mt-5 border-t border-border pt-5">
                          <RenewalReviewPanel
                            membershipId={renewal.id}
                            agencyName={renewal.agency.name}
                          />
                        </div>
                      ) : (
                        <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">
                          Approving renewals requires the membership.renewal.approve
                          permission.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Expiring within 60 days ({dueSoon.length})
        </h2>

        {dueSoon.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Nothing expiring soon"
            description="Memberships approaching expiry appear here so you can chase them."
            compact
          />
        ) : (
          <Card>
            <CardContent className="p-2">
              <ul className="divide-y divide-border">
                {dueSoon.map((membership) => {
                  const days = daysUntil(membership.expiryDate);
                  return (
                    <li key={membership.id}>
                      <Link
                        href={`/admin/members/${membership.agency.id}`}
                        className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">
                            {membership.agency.name}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {membership.agency.membershipId}
                          </span>
                        </span>
                        <StatusBadge status={membership.status} />
                        {!membership.feePaid && <Badge variant="danger">Fee unpaid</Badge>}
                        <span
                          className={
                            days !== null && days <= 14
                              ? "text-xs font-medium text-amber-600 dark:text-amber-400"
                              : "text-xs text-muted-foreground"
                          }
                        >
                          {formatDate(membership.expiryDate)}
                          {days !== null && ` · ${days}d`}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        )}
      </section>
    </>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
