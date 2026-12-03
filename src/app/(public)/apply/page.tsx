import type { Metadata } from "next";
import Link from "next/link";

import { ApplicationForm } from "@/app/(public)/apply/application-form";
import {
  Card,
  Container,
  Facts,
  Notice,
  PageHeader,
  buttonClass,
} from "@/components/kit";
import {
  getOrgProfile,
  getSettings,
  isPaymentInstructionsConfigured,
} from "@/lib/settings";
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

  const fee = settings["membership.feeAmount"] as number;
  const currency = settings["membership.currency"] as string;
  const durationMonths = settings["membership.durationMonths"] as number;

  return (
    <Container className="py-10 lg:py-12">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="Apply to join KOBAEC"
          description="Complete all six steps below. Applications are reviewed against documentation, business standing and conduct history."
          actions={
            <Link
              href="/apply/status"
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              Check application status
            </Link>
          }
        />

        <div className="mb-8 space-y-6">
          <Facts
            items={[
              {
                label: "Annual membership fee",
                value: formatCurrency(fee, currency),
              },
              {
                label: "Membership term",
                value: `${durationMonths} months (renewable)`,
              },
              {
                label: "Typical review time",
                value: "2 to 4 weeks from submission",
              },
            ]}
          />

          <Notice tone="info" title="Before you start">
            <ul className="mt-1 list-disc space-y-1 pl-5 text-small">
              <li>
                Prepare digital copies of your trade licence and owner NID (mandatory), plus
                any optional company registration, TIN, passport, and office photos (4 MB
                total upload limit).
              </li>
              <li>
                Pay the membership fee before submitting and keep a readable receipt
                showing the transaction ID.
              </li>
              <li>
                Use the agency&apos;s official email address for portal access and notices.{" "}
                <Link href="/policies" className="font-medium underline underline-offset-2">
                  Read KOBAEC policies first
                </Link>
                .
              </li>
            </ul>
          </Notice>
        </div>

        <ApplicationForm
          fee={fee}
          currency={currency}
          paymentInstructions={paymentConfigured ? rawPaymentInstructions : null}
          secretariatEmail={org.email}
          rulesPdfUrl={
            rules?.pdfFileKey
              ? policyPdfUrl(rules.pdfFileKey)
              : "/policies/rules-and-regulations"
          }
          rulesVersion={rules?.version ?? null}
        />

        <Card className="mt-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-body font-medium text-ink">Already applied?</p>
            <p className="mt-0.5 text-small text-ink-muted">
              Track your application with the reference number sent to your email.
            </p>
          </div>
          <Link
            href="/apply/status"
            className={buttonClass({ variant: "secondary" })}
          >
            Check application status
          </Link>
        </Card>
      </div>
    </Container>
  );
}
