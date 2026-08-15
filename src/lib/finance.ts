import type { FinanceCategory, FinanceDirection } from "@prisma/client";

import { prisma } from "@/lib/prisma";

/**
 * Association finances.
 *
 * The ledger has two sources and deliberately does not merge them in storage:
 *
 *   Payment             every taka an agency pays — membership fees on
 *                       approval, renewals, penalties, event fees. Written by
 *                       the workflows that verify them, so it is already
 *                       correct and needs no bookkeeping step.
 *
 *   FinanceTransaction  everything Payment structurally cannot hold —
 *                       expenses, and income with no agency behind it.
 *
 * Reports read both and combine them here. Copying member fees into a second
 * table would give two numbers that can disagree; one of them would eventually
 * be wrong and nobody would know which.
 *
 * Only VERIFIED payments count as income. Money that has been claimed but not
 * confirmed is not revenue.
 */

export const INCOME_CATEGORIES = [
  "SPONSORSHIP",
  "EVENT_REVENUE",
  "DONATION",
  "TRAINING_FEE",
  "INTEREST_INCOME",
  "OTHER_INCOME",
] as const satisfies readonly FinanceCategory[];

export const EXPENSE_CATEGORIES = [
  "OFFICE_RENT",
  "UTILITIES",
  "SALARIES_HONORARIA",
  "TRAVEL_TRANSPORT",
  "EVENTS_MEETINGS",
  "MARKETING_PROMOTION",
  "PRINTING_STATIONERY",
  "LEGAL_PROFESSIONAL",
  "SOFTWARE_HOSTING",
  "BANK_CHARGES",
  "GOVERNMENT_FEES",
  "HOSPITALITY",
  "REFUND_ISSUED",
  "OTHER_EXPENSE",
] as const satisfies readonly FinanceCategory[];

export const CATEGORY_LABELS: Record<FinanceCategory, string> = {
  SPONSORSHIP: "Sponsorship",
  EVENT_REVENUE: "Event revenue",
  DONATION: "Donation",
  TRAINING_FEE: "Training fee",
  INTEREST_INCOME: "Bank interest",
  OTHER_INCOME: "Other income",

  OFFICE_RENT: "Office rent",
  UTILITIES: "Utilities",
  SALARIES_HONORARIA: "Salaries & honoraria",
  TRAVEL_TRANSPORT: "Travel & transport",
  EVENTS_MEETINGS: "Events & meetings",
  MARKETING_PROMOTION: "Marketing & promotion",
  PRINTING_STATIONERY: "Printing & stationery",
  LEGAL_PROFESSIONAL: "Legal & professional",
  SOFTWARE_HOSTING: "Software & hosting",
  BANK_CHARGES: "Bank charges",
  GOVERNMENT_FEES: "Government fees",
  HOSPITALITY: "Hospitality",
  REFUND_ISSUED: "Refund issued",
  OTHER_EXPENSE: "Other expense",
};

export const PAYMENT_TYPE_LABELS: Record<string, string> = {
  MEMBERSHIP_FEE: "Membership fee",
  RENEWAL_FEE: "Renewal fee",
  APPLICATION_FEE: "Application fee",
  PENALTY: "Penalty",
  EVENT_FEE: "Event fee",
  OTHER: "Other",
};

/** A row in the combined ledger, whichever table it came from. */
export type LedgerRow = {
  id: string;
  source: "PAYMENT" | "MANUAL";
  direction: FinanceDirection;
  reference: string;
  date: Date;
  /** Human label for the category or payment type. */
  category: string;
  description: string;
  /** Which agency paid, or who we paid. */
  counterparty: string | null;
  /** Set when the counterparty is a member — links to their record. */
  agencyId: string | null;
  amount: number;
  currency: string;
  method: string | null;
  transactionRef: string | null;
  receiptFileKey: string | null;
  recordedBy: string | null;
};

export type Period = { from: Date; to: Date; label: string };

/** Named ranges the finance page offers, resolved against a supplied "now". */
export function resolvePeriod(key: string, now: Date): Period {
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (key) {
    case "this-month":
      return {
        from: new Date(y, m, 1),
        to: new Date(y, m + 1, 0, 23, 59, 59, 999),
        label: "This month",
      };
    case "last-month":
      return {
        from: new Date(y, m - 1, 1),
        to: new Date(y, m, 0, 23, 59, 59, 999),
        label: "Last month",
      };
    case "this-quarter": {
      const q = Math.floor(m / 3) * 3;
      return {
        from: new Date(y, q, 1),
        to: new Date(y, q + 3, 0, 23, 59, 59, 999),
        label: "This quarter",
      };
    }
    case "last-year":
      return {
        from: new Date(y - 1, 0, 1),
        to: new Date(y - 1, 11, 31, 23, 59, 59, 999),
        label: String(y - 1),
      };
    case "all-time":
      return { from: new Date(2000, 0, 1), to: new Date(y + 50, 0, 1), label: "All time" };
    case "this-year":
    default:
      return {
        from: new Date(y, 0, 1),
        to: new Date(y, 11, 31, 23, 59, 59, 999),
        label: String(y),
      };
  }
}

export const PERIOD_OPTIONS = [
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "this-quarter", label: "This quarter" },
  { value: "this-year", label: "This year" },
  { value: "last-year", label: "Last year" },
  { value: "all-time", label: "All time" },
];

/**
 * Pulls both sources for a period and returns one date-sorted ledger.
 *
 * Decimal is converted to number at this boundary. Association-scale sums stay
 * far inside the range a double represents exactly to the paisa, and every
 * consumer wants a number.
 */
export async function getLedger(period: Period): Promise<LedgerRow[]> {
  const [payments, manual] = await Promise.all([
    prisma.payment.findMany({
      where: {
        deletedAt: null,
        status: "VERIFIED",
        // paidAt is when the money moved; fall back to when it was recorded.
        OR: [
          { paidAt: { gte: period.from, lte: period.to } },
          { paidAt: null, createdAt: { gte: period.from, lte: period.to } },
        ],
      },
      select: {
        id: true,
        referenceNumber: true,
        type: true,
        amount: true,
        currency: true,
        method: true,
        transactionRef: true,
        paidAt: true,
        createdAt: true,
        receiptFileKey: true,
        note: true,
        agencyId: true,
        agency: { select: { name: true, membershipId: true } },
        verifiedBy: { select: { name: true } },
      },
    }),
    prisma.financeTransaction.findMany({
      where: {
        deletedAt: null,
        occurredAt: { gte: period.from, lte: period.to },
      },
      include: { recordedBy: { select: { name: true } } },
    }),
  ]);

  const rows: LedgerRow[] = [
    ...payments.map((p) => ({
      id: p.id,
      source: "PAYMENT" as const,
      direction: "INCOME" as FinanceDirection,
      reference: p.referenceNumber,
      date: p.paidAt ?? p.createdAt,
      category: PAYMENT_TYPE_LABELS[p.type] ?? p.type,
      description:
        p.note ??
        `${PAYMENT_TYPE_LABELS[p.type] ?? p.type} from ${p.agency?.name ?? "a member agency"}`,
      counterparty: p.agency
        ? `${p.agency.name}${p.agency.membershipId ? ` (${p.agency.membershipId})` : ""}`
        : null,
      agencyId: p.agencyId,
      amount: Number(p.amount),
      currency: p.currency,
      method: p.method,
      transactionRef: p.transactionRef,
      receiptFileKey: p.receiptFileKey,
      recordedBy: p.verifiedBy?.name ?? null,
    })),
    ...manual.map((t) => ({
      id: t.id,
      source: "MANUAL" as const,
      direction: t.direction,
      reference: t.referenceNumber,
      date: t.occurredAt,
      category: CATEGORY_LABELS[t.category] ?? t.category,
      description: t.description,
      counterparty: t.counterparty,
      agencyId: null,
      amount: Number(t.amount),
      currency: t.currency,
      method: t.method,
      transactionRef: t.transactionRef,
      receiptFileKey: t.receiptFileKey,
      recordedBy: t.recordedBy?.name ?? null,
    })),
  ];

  return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export type FinanceSummary = {
  income: number;
  expense: number;
  net: number;
  memberFeeIncome: number;
  otherIncome: number;
  incomeByCategory: { label: string; amount: number }[];
  expenseByCategory: { label: string; amount: number }[];
  monthly: { month: string; income: number; expense: number; net: number }[];
  count: number;
};

export function summarise(rows: LedgerRow[], period: Period): FinanceSummary {
  const income = rows.filter((r) => r.direction === "INCOME");
  const expense = rows.filter((r) => r.direction === "EXPENSE");

  const sum = (list: LedgerRow[]) => list.reduce((total, r) => total + r.amount, 0);

  const byCategory = (list: LedgerRow[]) => {
    const map = new Map<string, number>();
    for (const r of list) map.set(r.category, (map.get(r.category) ?? 0) + r.amount);
    return [...map.entries()]
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);
  };

  // Month buckets across the period, so a quiet month still shows as a gap
  // rather than vanishing from the chart.
  const months: FinanceSummary["monthly"] = [];
  const cursor = new Date(period.from.getFullYear(), period.from.getMonth(), 1);
  const end = new Date(period.to.getFullYear(), period.to.getMonth(), 1);

  // All-time spans decades; cap the trend so it stays readable.
  const MAX_MONTHS = 24;
  while (cursor <= end && months.length < MAX_MONTHS) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    const inMonth = rows.filter(
      (r) =>
        r.date.getFullYear() === cursor.getFullYear() &&
        r.date.getMonth() === cursor.getMonth(),
    );
    const mIncome = sum(inMonth.filter((r) => r.direction === "INCOME"));
    const mExpense = sum(inMonth.filter((r) => r.direction === "EXPENSE"));
    months.push({ month: key, income: mIncome, expense: mExpense, net: mIncome - mExpense });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const totalIncome = sum(income);
  const memberFeeIncome = sum(income.filter((r) => r.source === "PAYMENT"));

  return {
    income: totalIncome,
    expense: sum(expense),
    net: totalIncome - sum(expense),
    memberFeeIncome,
    otherIncome: totalIncome - memberFeeIncome,
    incomeByCategory: byCategory(income),
    expenseByCategory: byCategory(expense),
    monthly: months,
    count: rows.length,
  };
}

/** Sequential reference for a manual entry, e.g. "EXP-2026-0031". */
export async function generateFinanceReference(
  direction: FinanceDirection,
): Promise<string> {
  const prefix = direction === "INCOME" ? "INC" : "EXP";
  const year = new Date().getFullYear();

  const last = await prisma.financeTransaction.findFirst({
    where: { referenceNumber: { startsWith: `${prefix}-${year}-` } },
    orderBy: { referenceNumber: "desc" },
    select: { referenceNumber: true },
  });

  const next = last ? Number(last.referenceNumber.split("-")[2]) + 1 : 1;
  return `${prefix}-${year}-${String(next).padStart(4, "0")}`;
}
