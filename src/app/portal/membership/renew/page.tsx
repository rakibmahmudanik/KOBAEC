import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";
import { getCurrentMembership } from "@/lib/queries/portal";
import { getSettings, getOrgProfile } from "@/lib/settings";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/misc";
import { RenewalForm } from "@/app/portal/membership/renew/renewal-form";
import { formatDate, formatCurrency, daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Renew membership" };
export const dynamic = "force-dynamic";

export default async function RenewalPage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  if (!user.permissions.has("membership.renew")) redirect("/portal/membership");

  const [membership, agency, settings, org, pending] = await Promise.all([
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
  ]);

  if (!membership || !agency) redirect("/portal/membership");

  const daysLeft = daysUntil(membership.expiryDate);
  const fee = settings["membership.feeAmount"] as number;
  const currency = settings["membership.currency"] as string;

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/portal/membership"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to membership
      </Link>

      <PageHeader
        title="Renew membership"
        description={`Your current term ends ${formatDate(membership.expiryDate)}${
          typeof daysLeft === "number" && daysLeft >= 0 ? ` — ${daysLeft} days from now` : ""
        }.`}
      />

      {pending ? (
        <Alert variant="info" title="A renewal is already under review">
          You submitted a renewal for the term {formatDate(pending.startDate)} —{" "}
          {formatDate(pending.expiryDate)}. The secretariat is verifying your payment and
          documents. You will be notified when it is confirmed.
        </Alert>
      ) : (
        <>
          <Card className="mb-6">
            <CardContent className="p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Details on file
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Check these are current. If anything is wrong, correct it on the{" "}
                <Link
                  href="/portal/agency"
                  className="font-medium text-primary hover:underline"
                >
                  agency profile
                </Link>{" "}
                before submitting.
              </p>

              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <Row label="Trading name" value={agency.name} />
                <Row label="Legal name" value={agency.legalName} />
                <Row label="Trade licence" value={agency.tradeLicenseNo ?? "—"} />
                <Row label="Owner" value={agency.ownerName} />
                <Row label="Office" value={`${agency.officeAddress}, ${agency.city}`} />
                <Row label="Contact" value={`${agency.phone} · ${agency.email}`} />
              </dl>
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardContent className="p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Fee and new term
              </h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <Row label="Renewal fee" value={formatCurrency(fee, currency)} />
                <Row
                  label="New term length"
                  value={`${settings["membership.durationMonths"]} months`}
                />
                <Row
                  label="New term starts"
                  value={formatDate(
                    membership.expiryDate > new Date() ? membership.expiryDate : new Date(),
                  )}
                />
              </dl>

              <Alert variant="info" className="mt-4">
                Renewing early does not shorten your current term — the new period starts
                the day the current one ends. Pay the fee to the KOBAEC account, then record
                the transaction reference below. Contact {org.email} if you need the bank
                details.
              </Alert>
            </CardContent>
          </Card>

          <RenewalForm />
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{value}</dd>
    </div>
  );
}
