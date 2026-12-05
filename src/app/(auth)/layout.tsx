import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, ScrollText, Users } from "lucide-react";

import { KobaecWordmark } from "@/components/layout/brand";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-4 py-8 sm:px-8">
        <Link href="/" className="mb-auto" aria-label="KOBAEC home">
          <KobaecWordmark />
        </Link>

        <main className="mx-auto w-full max-w-sm py-10">{children}</main>

        <footer className="mt-auto text-xs text-muted-foreground">
          <p>
            Need help?{" "}
            <Link href="/contact" className="font-medium text-primary hover:underline">
              Contact the secretariat
            </Link>
          </p>
        </footer>
      </div>

      {/* Context panel — desktop only; it is decoration, not content. */}
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-center">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
          aria-hidden="true"
        />

        <div className="relative max-w-md">
          <h2 className="text-2xl font-semibold leading-snug">
            The KOBAEC member platform
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-brand-100">
            Policies, compliance, association communication and membership records for
            Bangladesh–Korea education consultancy agencies — in one place.
          </p>

          <ul className="mt-10 space-y-6">
            <Highlight
              icon={ScrollText}
              title="Policies and acknowledgement"
              body="Read the current version of every KOBAEC policy and record your agency's acceptance against the exact version."
            />
            <Highlight
              icon={ShieldCheck}
              title="Compliance at a glance"
              body="Membership status, document validity, fees and good standing — with the specific reason whenever something needs attention."
            />
            <Highlight
              icon={Users}
              title="Association business"
              body="Notices, meetings, voting and the internal discussion forum for member agencies."
            />
          </ul>
        </div>
      </aside>
    </div>
  );
}

function Highlight({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ElementType;
  title: string;
  body: string;
}) {
  return (
    <li className="flex gap-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-brand-200">{body}</p>
      </div>
    </li>
  );
}
