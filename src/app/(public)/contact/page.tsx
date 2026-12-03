import type { Metadata } from "next";
import Link from "next/link";

import { getOrgProfile } from "@/lib/settings";
import { Container, PageHeader, Card, Facts, Notice, buttonClass } from "@/components/kit";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact the KOBAEC secretariat — general enquiries, membership questions, verification concerns and complaints about member agencies.",
};

export const revalidate = 3600;

const SUBJECTS: Record<
  string,
  { title: string; body: string; tone: "warning" | "danger" | "info" }
> = {
  verification: {
    title: "Reporting a verification concern",
    body: "If an agency is claiming KOBAEC membership that the verification tool does not confirm, or the details shown do not match the agency you are dealing with, write to us with the agency name, the membership ID claimed, and where you saw the claim.",
    tone: "warning",
  },
  complaint: {
    title: "Making a complaint about a member agency",
    body: "Complaints are handled under the published Complaint Policy: acknowledgement within five working days, the agency is given the substance and fourteen days to respond, then investigation and a written decision. Include dates, amounts and any supporting documents.",
    tone: "danger",
  },
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const org = await getOrgProfile();
  const { subject } = await searchParams;
  const context = subject ? SUBJECTS[subject] : undefined;

  return (
    <Container className="py-12 md:py-16">
      <PageHeader
        title="Contact the KOBAEC secretariat"
        description="For membership enquiries, verification concerns, complaints about member agencies, or general questions about the association."
      />

      {context && (
        <div className="mt-8 max-w-reading">
          <Notice tone={context.tone} title={context.title}>
            {context.body}
          </Notice>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card>
          <h2 className="text-h3 font-semibold">How to reach us</h2>
          <p className="mt-2 max-w-reading text-small text-muted-foreground">
            Email is the fastest route and creates a written record, which matters if your enquiry later becomes a formal complaint. Include your name, contact number and — where relevant — the agency name and membership ID.
          </p>

          <div className="mt-6">
            <Facts
              items={[
                {
                  label: "Email",
                  value: (
                    <a
                      href={`mailto:${org.email}`}
                      className="text-primary underline underline-offset-4"
                    >
                      {org.email}
                    </a>
                  ),
                },
                {
                  label: "Telephone",
                  value: (
                    <div>
                      <a href={`tel:${org.phone}`} className="hover:underline">
                        {org.phone}
                      </a>
                      <p className="mt-0.5 text-caption text-muted-foreground">
                        Sunday–Thursday, 10:00–18:00 (Bangladesh Standard Time)
                      </p>
                    </div>
                  ),
                },
                { label: "Secretariat address", value: org.address },
              ]}
            />
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-h3 font-semibold">Common actions</h2>
            <ul className="mt-4 grid gap-2 text-small">
              <li>
                <Link href="/verify" className={buttonClass({ variant: "primary", className: "w-full" })}>
                  Verify an agency
                </Link>
              </li>
              <li>
                <Link href="/apply" className={buttonClass({ variant: "secondary", className: "w-full" })}>
                  Apply for membership
                </Link>
              </li>
              <li>
                <Link href="/policies" className={buttonClass({ variant: "ghost", className: "w-full" })}>
                  Read the policies
                </Link>
              </li>
            </ul>
          </div>
        </Card>
      </div>

      <Card className="mt-8">
        <h2 className="text-h3 font-semibold">What KOBAEC can and cannot do</h2>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-small font-semibold">We can</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-small text-muted-foreground">
              <li>Confirm whether an agency holds current membership.</li>
              <li>Investigate conduct by a member agency under our policies.</li>
              <li>Issue warnings, suspend or terminate a membership.</li>
              <li>Publish standards that members must follow.</li>
            </ul>
          </div>
          <div>
            <p className="text-small font-semibold">We cannot</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-small text-muted-foreground">
              <li>Influence a university admission decision.</li>
              <li>Influence or expedite a visa decision or embassy appointment.</li>
              <li>Act against an agency that is not a KOBAEC member.</li>
              <li>Recover money on your behalf; that is a matter for the courts.</li>
            </ul>
          </div>
        </div>
      </Card>
    </Container>
  );
}
