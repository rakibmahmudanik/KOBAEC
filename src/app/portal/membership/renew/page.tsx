import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { getCurrentMembership } from "@/lib/queries/portal";
import {
  getOrgProfile,
  getSettings,
  isPaymentInstructionsConfigured,
} from "@/lib/settings";
import { Card, Facts, Notice, PageHeader, formatDate } from "@/components/kit";
import { RenewalForm } from "@/app/portal/membership/renew/renewal-form";
import { daysUntil, formatCurrency } from "@/lib/utils";

export const metadata: Metadata = { title: "Renew membership" };
export const dynamic = "force-dynamic";

export default async function RenewalPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  if (!user.permissions.has("membership.renew")) redirect("/portal/membership");

  const [membership, agency, settings, org, pending, paymentRow] = await Promise.all([
    getCurrentMembership(agencyId),
    prisma.agency.findUnique({
      where: { id: agencyId },
      select: {
        name: true,
        legalName: true,
        officeAddress: true,
        city: true,
        phone: true,
        email: true,
        tradeLicenseNo: true,
        ownerName: true,
      },
    }),
    getSettings([
      "membership.feeAmount",
      "membership.currency",
      "membership.durationMonths",
    ]),
    getOrgProfile(),
    prisma.membership.findFirst({
      where: { agencyId, deletedAt: null, status: "RENEWAL_PENDING" },
      select: { id: true, startDate: true, expiryDate: true },
    }),
    prisma.systemSetting.findUnique({
      where: { key: "membership.paymentInstructions" },
      select: { value: true },
    }),
  ]);

  if (!membership || !agency) redirect("/portal/membership");

  const daysLeft = daysUntil(membership.expiryDate);
  const fee = settings["membership.feeAmount"] as number;
  const currency = settings["membership.currency"] as string;
  const rawPaymentInstructions =
    typeof paymentRow?.value === "string" ? paymentRow.value : "";
  const paymentConfigured = isPaymentInstructionsConfigured(rawPaymentInstructions);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/portal/membership"
        className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to membership
      </Link>

      <PageHeader
        title="Renew membership"
        description={`Your current term ends ${formatDate(membership.expiryDate)}${
          typeof daysLeft === "number" && daysLeft >= 0 ? ` — ${daysLeft} days remaining` : ""
        }.`}
      />

      {pending ? (
        <Notice tone="info" title="A renewal is already under review">
          You submitted a renewal for the term {formatDate(pending.startDate)} —{" "}
          {formatDate(pending.expiryDate)}. The secretariat is verifying your payment and
          documents and will notify you when confirmed.
        </Notice>
      ) : (
        <>
          <Card className="space-y-4">
            <div>
              <h2 className="text-h3 text-ink">Details on file</h2>
              <p className="mt-1 text-small text-ink-muted">
                Check these details are current. Update anything out of date on your{" "}
                <Link
                  href="/portal/agency"
                  className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                >
                  agency profile
                </Link>{" "}
                before submitting.
              </p>
            </div>

            <Facts
              items={[
                { label: "Trading name", value: agency.name },
                { label: "Legal name", value: agency.legalName },
                { label: "Trade licence", value: agency.tradeLicenseNo ?? "—" },
                { label: "Owner", value: agency.ownerName },
                { label: "Office", value: `${agency.officeAddress}, ${agency.city}` },
                { label: "Contact", value: `${agency.phone} · ${agency.email}` },
              ]}
            />
          </Card>

          <Card className="space-y-4">
            <h2 className="text-h3 text-ink">Fee and new term</h2>
            <Facts
              items={[
                { label: "Renewal fee", value: formatCurrency(fee, currency) },
                {
                  label: "New term length",
                  value: `${settings["membership.durationMonths"]} months`,
                },
                {
                  label: "New term starts",
                  value: formatDate(
                    membership.expiryDate > new Date() ? membership.expiryDate : new Date(),
                  ),
                },
              ]}
            />

            {paymentConfigured ? (
              <div className="rounded-md border border-border bg-surface-muted p-4 text-small">
                <p className="font-medium text-ink">Official payment instructions</p>
                <p className="mt-1.5 whitespace-pre-line text-ink-muted">
                  {rawPaymentInstructions}
                </p>
              </div>
            ) : (
              <Notice tone="info" title="Payment accounts">
                Renewing early does not shorten your current term — the new period starts
                when the current one ends. Contact{" "}
                <a href={`mailto:${org.email}`} className="font-medium underline">
                  {org.email}
                </a>{" "}
                to confirm the current secretariat payment account before sending your fee.
              </Notice>
            )}
          </Card>

          <RenewalForm />
        </>
      )}
    </div>
  );
}
