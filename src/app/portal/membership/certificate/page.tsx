import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import QRCode from "qrcode";

import { requireAuth } from "@/lib/session";
import { getCurrentMembership } from "@/lib/queries/portal";
import { getOrgProfile } from "@/lib/settings";
import { Certificate, Notice, buttonClass } from "@/components/kit";
import { KobaecWordmark } from "@/components/layout/brand";
import { PrintButton } from "@/components/shared/print-button";
import { humanizeEnum } from "@/lib/utils";
import { APP_URL } from "@/lib/env";

export const metadata: Metadata = {
  title: "Membership certificate",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CertificatePage() {
  const user = await requireAuth();
  const agencyId = user.agencyId!;

  const [membership, org] = await Promise.all([
    getCurrentMembership(agencyId),
    getOrgProfile(),
  ]);

  if (!membership?.certificateSerial) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          href="/portal/membership"
          className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to membership
        </Link>

        <Notice tone="warning" title="No certificate issued yet">
          A membership certificate is issued once the membership fee is settled and your
          required documents are verified. Check your compliance page for what is
          outstanding.
        </Notice>

        <div>
          <Link
            href="/portal/compliance"
            className={buttonClass({ variant: "primary", size: "sm" })}
          >
            View compliance status
          </Link>
        </div>
      </div>
    );
  }

  const membershipId = user.agency?.membershipId ?? "—";
  const verifyUrl = `${APP_URL}/verify?id=${encodeURIComponent(user.agency?.membershipId ?? "")}`;

  // Embedded as data URI so browser print works offline without network requests.
  const qrDataUri = await QRCode.toDataURL(verifyUrl, {
    margin: 1,
    width: 180,
    errorCorrectionLevel: "M",
    color: { dark: "#0f2942", light: "#ffffff" },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/portal/membership"
          className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to membership
        </Link>

        <PrintButton />
      </div>

      <Certificate
        logo={<KobaecWordmark />}
        agencyName={user.agency?.name ?? "Member Agency"}
        membershipId={`${membershipId} · ${humanizeEnum(membership.type)} · ${membership.certificateSerial}`}
        validFrom={membership.startDate}
        validUntil={membership.expiryDate}
        qr={
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={qrDataUri}
            alt={`QR code linking to public verification for ${membershipId}`}
            className="mx-auto size-24"
          />
        }
        verifyUrl={verifyUrl}
        signatories={[
          { name: "President", role: org.fullName },
          { name: "General Secretary", role: org.fullName },
        ]}
      />

      <p className="no-print mx-auto max-w-reading text-center text-caption text-ink-muted">
        This certificate reflects membership status at the moment of printing. The QR
        code and verification address above always resolve to live public status.
      </p>
    </div>
  );
}
