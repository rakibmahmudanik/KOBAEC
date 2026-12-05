import Link from "next/link";
import { unstable_cache } from "next/cache";
import { Mail, Phone, MapPin, ShieldAlert, AlertOctagon, HelpCircle } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { SectionHeading } from "@/components/shared/page-header";
import { getOrgProfile } from "@/lib/settings";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "Contact the secretariat",
  description:
    "Contact the KOBAEC secretariat — general enquiries, membership questions, verification concerns and complaints about member agencies.",
  path: "/contact",
});

export const revalidate = 3600;

const getCachedContactOrg = unstable_cache(
  () => getOrgProfile(),
  ["public-contact-org"],
  { revalidate: 3600, tags: ["settings"] },
);

const SUBJECTS: Record<
  string,
  { title: string; body: string; icon: React.ElementType; tone: "warning" | "destructive" | "info" }
> = {
  verification: {
    title: "Reporting a verification concern",
    body: "If an agency is claiming KOBAEC membership that the verification tool does not confirm, or the details shown do not match the agency you are dealing with, tell us. Include the agency name, the membership ID claimed, and where you saw the claim.",
    icon: ShieldAlert,
    tone: "warning",
  },
  complaint: {
    title: "Making a complaint about a member agency",
    body: "Complaints are handled under the published Complaint Policy: acknowledgement within five working days, the agency is given the substance and fourteen days to respond, then investigation and a written decision. Include dates, amounts and any documents you hold.",
    icon: AlertOctagon,
    tone: "destructive",
  },
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const org = await getCachedContactOrg();
  const { subject } = await searchParams;
  const context = subject ? SUBJECTS[subject] : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <SectionHeading
        eyebrow="Contact"
        title="Contact the KOBAEC secretariat"
        description="For membership enquiries, verification concerns, complaints about member agencies, or general questions about the association."
      />

      {context && (
        <Alert variant={context.tone} className="mb-8" title={context.title}>
          {context.body}
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardContent className="p-7">
            <h2 className="font-semibold">How to reach us</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Email is the fastest route and creates a written record, which matters if
              your enquiry later becomes a formal complaint. Include your name, contact
              number and — where relevant — the agency name and membership ID.
            </p>

            <ul className="mt-6 space-y-5">
              <ContactRow icon={Mail} label="Email">
                <a href={`mailto:${org.email}`} className="text-primary hover:underline">
                  {org.email}
                </a>
              </ContactRow>
              <ContactRow icon={Phone} label="Telephone">
                <a href={`tel:${org.phone}`} className="hover:text-primary">
                  {org.phone}
                </a>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Sunday–Thursday, 10:00–18:00 (Bangladesh Standard Time)
                </p>
              </ContactRow>
              <ContactRow icon={MapPin} label="Secretariat address">
                {org.address}
              </ContactRow>
            </ul>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <QuickAction
            icon={ShieldAlert}
            title="Verify an agency"
            body="Check membership status before you transact."
            href="/verify"
            label="Open verification"
          />
          <QuickAction
            icon={HelpCircle}
            title="Apply for membership"
            body="For registered consultancy agencies."
            href="/apply"
            label="Start an application"
          />
          <QuickAction
            icon={AlertOctagon}
            title="Read the policies"
            body="The standards members are held to."
            href="/policies"
            label="View policies"
          />
        </div>
      </div>

      <Card className="mt-8 border-dashed">
        <CardContent className="p-6">
          <h2 className="font-semibold">What KOBAEC can and cannot do</h2>
          <div className="mt-3 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium">We can</p>
              <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                <li>— Confirm whether an agency holds current membership.</li>
                <li>— Investigate conduct by a member agency under our policies.</li>
                <li>— Issue warnings, suspend or terminate a membership.</li>
                <li>— Publish standards that members must follow.</li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-medium">We cannot</p>
              <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                <li>— Influence a university admission decision.</li>
                <li>— Influence or expedite a visa decision or embassy appointment.</li>
                <li>— Act against an agency that is not a KOBAEC member.</li>
                <li>— Recover money on your behalf; that is a matter for the courts.</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm">{children}</div>
      </div>
    </li>
  );
}

function QuickAction({
  icon: Icon,
  title,
  body,
  href,
  label,
}: {
  icon: React.ElementType;
  title: string;
  body: string;
  href: string;
  label: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <Icon className="mb-2 size-4 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
        <Button asChild variant="outline" size="sm" className="mt-3 w-full">
          <Link href={href}>{label}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
