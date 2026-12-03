import type { Metadata } from "next";
import Link from "next/link";
import { FileCheck2, Info } from "lucide-react";

import { ApplicationForm } from "@/app/(public)/apply/application-form";
import { SectionHeading } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { getSettings, getOrgProfile, isPaymentInstructionsConfigured } from "@/lib/settings";
import { prisma } from "@/lib/prisma";
import { policyPdfUrl } from "@/lib/policy-pdf";
import { formatCurrency } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Apply for membership",
  description:
    "Apply for KOBAEC membership. Registered Bangladeshi education consultancy agencies working on Korean admissions and visa processing may submit an application for review.",
};

export const dynamic = "force-dynamic";

export default async function ApplyPage() {
  const [settings, org, paymentRow, rules] = await Promise.all([
    getSettings([
      "membership.feeAmount",
      "membership.currency",
      "membership.durationMonths",
    ]),
    getOrgProfile(),
    prisma.systemSetting.findUnique({
      where: { key: "membership.paymentInstructions" },
      select: { value: true },
    }),
    prisma.policyVersion.findFirst({
      where: {
        status: "PUBLISHED",
        policy: { slug: "rules-and-regulations", deletedAt: null },
      },
      orderBy: { versionNumber: "desc" },
      select: { version: true, pdfFileKey: true },
    }),
  ]);

  const rawPaymentInstructions =
    typeof paymentRow?.value === "string" ? paymentRow.value : "";
  const paymentConfigured = isPaymentInstructionsConfigured(rawPaymentInstructions);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
      <SectionHeading
        eyebrow="Membership application"
        title="Apply to join KOBAEC"
        description="Complete every section below. Applications are reviewed against documentation, business standing and conduct history — incomplete submissions delay the process."
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <FactCard
          label="Annual membership fee"
          value={formatCurrency(
            settings["membership.feeAmount"] as number,
            settings["membership.currency"] as string,
          )}
          hint="Payable with this application"
        />
        <FactCard
          label="Membership term"
          value={`${settings["membership.durationMonths"]} months`}
          hint="Renewable"
        />
        <FactCard label="Typical review time" value="2–4 weeks" hint="From submission" />
      </div>

      <Alert variant="info" className="mb-8" title="Before you start">
        <ul className="mt-1.5 space-y-1 text-sm">
          <li>
            Have digital copies ready: trade licence and owner NID are mandatory; TIN
            certificate, company registration, passport and office photographs strengthen
            the application.
          </li>
          <li>
            Pay the membership fee before you submit, and have the receipt ready to
            upload. Applications without a verifiable receipt cannot be approved.
          </li>
          <li>
            Use the agency&apos;s official email address. Approval notices, the membership ID
            and portal access all go to it.
          </li>
          <li>
            By applying you agree to be bound by KOBAEC policies.{" "}
            <Link href="/policies" className="font-medium underline underline-offset-2">
              Read them first
            </Link>
            .
          </li>
        </ul>
      </Alert>

      <ApplicationForm
        fee={settings["membership.feeAmount"] as number}
        currency={settings["membership.currency"] as string}
        paymentInstructions={paymentConfigured ? rawPaymentInstructions : null}
        secretariatEmail={org.email}
        rulesPdfUrl={
          rules?.pdfFileKey
            ? policyPdfUrl(rules.pdfFileKey)
            : "/policies/rules-and-regulations"
        }
        rulesVersion={rules?.version ?? null}
      />

      <Card className="mt-8 border-dashed">
        <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
          <FileCheck2 className="size-7 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-medium">Already applied?</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Track your application with the reference number sent to your email.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/apply/status">Check application status</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function FactCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-lg font-semibold">{value}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Info className="size-3" aria-hidden="true" />
          {hint}
        </p>
      </CardContent>
    </Card>
  );
}
