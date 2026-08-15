import type { Metadata } from "next";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Download,
  Receipt,
  Building2,
} from "lucide-react";

import { requirePermission } from "@/lib/session";
import {
  getLedger,
  summarise,
  resolvePeriod,
  PERIOD_OPTIONS,
} from "@/lib/finance";
import { getSetting } from "@/lib/settings";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatsCard } from "@/components/shared/stats-card";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { TransactionPanel } from "@/app/admin/finance/transaction-panel";
import { formatCurrency, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Finance" };
export const dynamic = "force-dynamic";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; view?: string }>;
}) {
  const user = await requirePermission("finance.view");
  const params = await searchParams;

  const period = resolvePeriod(params.period ?? "this-year", new Date());
  const currency = await getSetting<string>("membership.currency", "BDT");

  const ledger = await getLedger(period);
  const summary = summarise(ledger, period);

  const canManage = user.permissions.has("finance.manage");
  const view = params.view ?? "all";
  const visible =
    view === "income"
      ? ledger.filter((r) => r.direction === "INCOME")
      : view === "expense"
        ? ledger.filter((r) => r.direction === "EXPENSE")
        : ledger;

  const money = (n: number) => formatCurrency(n, currency);
  const peak = Math.max(
    1,
    ...summary.monthly.map((m) => Math.max(m.income, m.expense)),
  );

  return (
    <>
      <PageHeader
        title="Finance"
        description={`Operating income and expenses for ${period.label.toLowerCase()}.`}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Finance" }]}
        actions={
          user.permissions.has("finance.export") && ledger.length > 0 ? (
            <Button asChild variant="outline">
              <Link href={`/api/export/finance?period=${params.period ?? "this-year"}`}>
                <Download className="size-4" />
                Export CSV
              </Link>
            </Button>
          ) : null
        }
      />

      <FilterBar>
        <FilterSelect
          paramName="period"
          label="Period"
          allLabel="This year"
          options={PERIOD_OPTIONS}
        />
        <FilterSelect
          paramName="view"
          label="Show"
          allLabel="Income and expenses"
          options={[
            { value: "income", label: "Income only" },
            { value: "expense", label: "Expenses only" },
          ]}
        />
      </FilterBar>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Total income"
          value={money(summary.income)}
          hint={`${money(summary.memberFeeIncome)} from member fees`}
          icon={TrendingUp}
          tone="success"
        />
        <StatsCard
          label="Total expenses"
          value={money(summary.expense)}
          hint={`${summary.expenseByCategory.length} categor${summary.expenseByCategory.length === 1 ? "y" : "ies"}`}
          icon={TrendingDown}
          tone={summary.expense > 0 ? "warning" : "default"}
        />
        <StatsCard
          label={summary.net >= 0 ? "Net surplus" : "Net deficit"}
          value={money(Math.abs(summary.net))}
          hint={period.label}
          icon={Wallet}
          tone={summary.net >= 0 ? "success" : "danger"}
        />
        <StatsCard
          label="Other income"
          value={money(summary.otherIncome)}
          hint="Sponsorship, events, donations"
          icon={Building2}
        />
      </div>

      {canManage && (
        <div className="mt-6">
          <TransactionPanel currency={currency} />
        </div>
      )}

      <Alert variant="info" className="mt-6" title="Where member fees come from">
        Membership and renewal fees appear here automatically the moment their payment is
        verified — each one carries the paying agency&apos;s name and membership ID. Do not
        re-enter them by hand; only record income that did not arrive as a member payment.
      </Alert>

      {/* ── Monthly trend ────────────────────────────────────────────────── */}
      {summary.monthly.length > 1 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Month by month</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {summary.monthly.map((m) => (
                <li key={m.month} className="flex flex-wrap items-center gap-3">
                  <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                    {m.month}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex h-2 overflow-hidden rounded-full bg-muted">
                      <span
                        className="bg-emerald-500"
                        style={{ width: `${(m.income / peak) * 100}%` }}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="flex h-2 overflow-hidden rounded-full bg-muted">
                      <span
                        className="bg-rose-500"
                        style={{ width: `${(m.expense / peak) * 100}%` }}
                        aria-hidden="true"
                      />
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums">
                    <span className="block text-emerald-600 dark:text-emerald-400">
                      +{money(m.income)}
                    </span>
                    <span className="block text-rose-600 dark:text-rose-400">
                      −{money(m.expense)}
                    </span>
                  </span>
                  <span
                    className={`w-24 shrink-0 text-right text-sm font-medium tabular-nums ${
                      m.net >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {m.net >= 0 ? "+" : "−"}
                    {money(Math.abs(m.net))}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* ── Category breakdown ───────────────────────────────────────────── */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Breakdown
          title="Income by source"
          rows={summary.incomeByCategory}
          total={summary.income}
          currency={currency}
          tone="income"
        />
        <Breakdown
          title="Expenses by category"
          rows={summary.expenseByCategory}
          total={summary.expense}
          currency={currency}
          tone="expense"
        />
      </div>

      {/* ── Ledger ──────────────────────────────────────────────────────── */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />
            Ledger ({visible.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          {visible.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Receipt}
                title="Nothing recorded in this period"
                description="Verified member payments appear here automatically. Expenses are recorded above."
                compact
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Reference</th>
                    <th className="px-4 py-2.5 font-medium">Description</th>
                    <th className="px-4 py-2.5 font-medium">Category</th>
                    <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                    <th className="px-4 py-2.5 font-medium">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map((row) => (
                    <tr key={`${row.source}-${row.id}`} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDate(row.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                        {row.reference}
                        {row.source === "PAYMENT" && (
                          <Badge variant="secondary" className="ml-1.5">
                            Auto
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="block">{row.description}</span>
                        {row.counterparty && (
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {row.agencyId ? (
                              <Link
                                href={`/admin/members/${row.agencyId}`}
                                className="hover:text-primary hover:underline"
                              >
                                {row.counterparty}
                              </Link>
                            ) : (
                              row.counterparty
                            )}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {row.category}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums ${
                          row.direction === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {row.direction === "INCOME" ? "+" : "−"}
                        {formatCurrency(row.amount, row.currency)}
                      </td>
                      <td className="px-4 py-3">
                        {row.receiptFileKey ? (
                          <a
                            href={`/api/files/${row.receiptFileKey}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-primary hover:underline"
                          >
                            View
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Breakdown({
  title,
  rows,
  total,
  currency,
  tone,
}: {
  title: string;
  rows: { label: string; amount: number }[];
  total: number;
  currency: string;
  tone: "income" | "expense";
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState title="Nothing recorded" compact />
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => {
              const share = total > 0 ? (row.amount / total) * 100 : 0;
              return (
                <li key={row.label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm">{row.label}</span>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {formatCurrency(row.amount, currency)}
                      <span className="ml-1.5 text-xs text-muted-foreground">
                        {share.toFixed(0)}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={
                        tone === "income" ? "h-full bg-emerald-500" : "h-full bg-rose-500"
                      }
                      style={{ width: `${share}%` }}
                      aria-hidden="true"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
