import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import QRCode from "qrcode";

import { requireAuth } from "@/lib/session";
import { getCurrentMembership } from "@/lib/queries/portal";
import { getOrgProfile } from "@/lib/settings";
import { Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/shared/print-button";
import { formatDate, humanizeEnum } from "@/lib/utils";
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
      <div className="mx-auto max-w-2xl">
        <Link
          href="/portal/membership"
          className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to membership
        </Link>

        <Alert variant="warning" title="No certificate issued yet">
          A membership certificate is issued once the membership fee is settled and your
          required documents are verified. Check your compliance page for what is
          outstanding.
        </Alert>

        <Button asChild className="mt-4">
          <Link href="/portal/compliance">View compliance status</Link>
        </Button>
      </div>
    );
  }

  const verifyUrl = `${APP_URL}/verify?id=${user.agency?.membershipId ?? ""}`;

  // Rendered server-side as a data URI so the certificate prints without any
  // network request — a printed copy must not depend on a live CDN.
  const qrDataUri = await QRCode.toDataURL(verifyUrl, {
    margin: 1,
    width: 220,
    errorCorrectionLevel: "M",
    color: { dark: "#0f2942", light: "#ffffff" },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/portal/membership"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to membership
        </Link>

        {/* Print-to-PDF is the browser's job; no server-side PDF pipeline needed. */}
        <PrintButton />
      </div>

      {/* Certificate — fixed light palette so it prints identically in any theme. */}
      <div className="mx-auto aspect-[1/1.414] w-full max-w-[820px] border-[10px] border-double border-[#0f2942] bg-white p-10 text-[#0f172a] shadow-lg sm:p-14">
        <div className="flex h-full flex-col">
          <header className="text-center">
            {/* The lockup carries the name, so it is not repeated beneath. */}
            <Image
              src="/kobaec-logo.png"
              alt="KOBAEC"
              width={960}
              height={719}
              className="mx-auto h-20 w-auto"
            />
            <p className="mt-3 text-[10px] uppercase tracking-[0.15em] text-[#475569]">
              {org.fullName}
            </p>
          </header>

          <div className="mx-auto my-8 h-px w-24 bg-[#0f2942]" />

          <section className="text-center">
            <p className="text-[11px] uppercase tracking-[0.25em] text-[#475569]">
              Certificate of membership
            </p>
            <p className="mt-8 text-sm text-[#475569]">This is to certify that</p>
            <h1 className="mt-3 text-2xl font-bold leading-tight text-[#0f2942] sm:text-3xl">
              {user.agency?.name}
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-[#334155]">
              is a registered member of the Korea–Bangladesh Association of Education
              Consultancies, and is bound by its published policies, code of conduct and
              disciplinary procedures.
            </p>
          </section>

          <dl className="mx-auto mt-10 grid w-full max-w-lg grid-cols-2 gap-x-8 gap-y-5 text-center">
            <Field label="Membership ID" value={user.agency?.membershipId ?? "—"} mono />
            <Field label="Membership type" value={humanizeEnum(membership.type)} />
            <Field label="Valid from" value={formatDate(membership.startDate)} />
            <Field label="Valid until" value={formatDate(membership.expiryDate)} />
          </dl>

          <div className="mt-auto grid grid-cols-3 items-end gap-4 pt-10">
            <div className="text-center">
              <div className="mx-auto mb-1 h-px w-full max-w-[140px] bg-[#94a3b8]" />
              <p className="text-[10px] uppercase tracking-wider text-[#475569]">
                President
              </p>
            </div>

            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUri}
                alt={`QR code linking to the public verification page for ${user.agency?.membershipId}`}
                className="mx-auto size-24"
              />
              <p className="mt-1 text-[9px] text-[#475569]">Scan to verify</p>
            </div>

            <div className="text-center">
              <div className="mx-auto mb-1 h-px w-full max-w-[140px] bg-[#94a3b8]" />
              <p className="text-[10px] uppercase tracking-wider text-[#475569]">
                General Secretary
              </p>
            </div>
          </div>

          <footer className="mt-6 border-t border-[#e2e8f0] pt-3 text-center">
            <p className="font-mono text-[10px] text-[#475569]">
              {membership.certificateSerial}
            </p>
            <p className="mt-0.5 text-[9px] text-[#64748b]">
              Verify the current status of this membership at {verifyUrl}
            </p>
          </footer>
        </div>
      </div>

      <p className="mx-auto mt-5 max-w-[820px] text-xs text-muted-foreground print:hidden">
        This certificate reflects membership status at the moment of printing. The QR code
        and verification link always resolve to live status — a printed certificate is
        never proof of current membership on its own.
      </p>
    </div>
  );
}

function Field({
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
      <dt className="text-[10px] uppercase tracking-wider text-[#475569]">{label}</dt>
      <dd className={`mt-1 text-sm font-semibold ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
