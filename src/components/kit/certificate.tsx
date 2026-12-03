import type { ReactNode } from "react";
import { formatDate } from "./format";

export function Certificate({ logo, agencyName, membershipId, validFrom, validUntil, qr, verifyUrl, signatories }: {
  logo: ReactNode; agencyName: string; membershipId: string; validFrom: Date; validUntil: Date;
  qr: ReactNode; verifyUrl: string; signatories: { name: string; role: string }[];
}) {
  // Always printed on white, independent of the screen theme.
  return (
    <article className="mx-auto max-w-4xl border-4 border-double border-brand-800 bg-white p-6 text-brand-950 md:p-12 print:max-w-none">
      <header className="flex flex-wrap items-center justify-between gap-4">{logo}<p className="font-mono text-small">{membershipId}</p></header>
      <div className="py-10 text-center">
        <h1 className="text-h2 font-semibold">Certificate of membership</h1>
        <p className="mt-6 text-small">This certifies that</p>
        <p className="mt-2 text-h1 font-semibold">{agencyName}</p>
        <p className="mx-auto mt-4 max-w-reading text-small">is a member of the Korea Bangladesh Education Council for the term {formatDate(validFrom)} to {formatDate(validUntil)}.</p>
      </div>
      <footer className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-wrap gap-8">{signatories.map((s) => <p key={s.name} className="min-w-40 border-t border-brand-800 pt-2 text-caption"><span className="block font-semibold">{s.name}</span>{s.role}</p>)}</div>
        <div className="text-center text-caption">{qr}<p className="mt-1 max-w-52 break-all">{verifyUrl}</p></div>
      </footer>
      <p className="mt-6 text-center text-caption">Membership can change during the term. Confirm current status at the address above.</p>
    </article>
  );
}
