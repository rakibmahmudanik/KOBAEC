import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { Container, Section, Card, PageHeader, buttonClass } from "@/components/kit";

export const metadata: Metadata = {
  title: "About KOBAEC",
  description:
    "KOBAEC is the association of Bangladeshi education consultancy agencies working on Korean university admission, application processing and visa services.",
};

export const revalidate = 3600;

const PILLARS = [
  [
    "Sets standards",
    "The executive committee adopts and maintains the policies governing recruitment, advertising, document handling, financial conduct and student transfer. Every version is archived; nothing is silently rewritten.",
  ],
  [
    "Verifies membership",
    "Each member holds a unique membership ID that any student, parent or university can check against live status and good standing — before money changes hands, not after.",
  ],
  [
    "Enforces conduct",
    "Complaints follow a defined process with evidence, response, hearing and written decision. Outcomes are recorded permanently and can include suspension or termination.",
  ],
] as const;

const REQUIREMENTS = [
  "A valid Bangladeshi trade licence and, where applicable, company registration and TIN.",
  "A verifiable physical office that students can visit.",
  "An identified owner who accepts responsibility for the agency's conduct and staff.",
  "Acceptance of all KOBAEC policies, including future published versions.",
  "No unresolved history of document fraud or financial harm to students.",
] as const;

export default async function AboutPage() {
  const [memberCount, policyCount, activeExecutives, minCounter] = await Promise.all([
    prisma.agency.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.policy.count({
      where: { deletedAt: null, versions: { some: { status: "PUBLISHED" } } },
    }),
    prisma.executivePosition.count({
      where: { isActive: true, deletedAt: null },
    }),
    getSetting<number>("features.minPublicMemberCounter", 10),
  ]);

  const showMemberCount = memberCount >= minCounter;

  return (
    <>
      <section className="border-b bg-card py-12 md:py-16">
        <Container>
          <div className="max-w-reading">
            <PageHeader
              title="Korea Bangladesh Education Council"
              description="KOBAEC is a membership association of Bangladeshi education consultancy agencies working with students seeking admission to universities in the Republic of Korea."
            />
            <div className="mt-6 space-y-4 text-body text-muted-foreground">
              <p>
                Member agencies assist students with programme selection, university application processing, and student visa documentation.
              </p>
              <p>
                The association exists because the consultancy market between Bangladesh and Korea grew faster than any shared standard of practice. Students commit substantial family savings on the strength of an agency&apos;s word. KOBAEC member agencies operate under published policies, accept a binding code of conduct, and remain subject to a formal complaints and disciplinary process.
              </p>
            </div>
          </div>
        </Container>
      </section>

      <Section title="Mission and vision">
        <div id="mission" className="grid gap-6 md:grid-cols-2">
          <Card>
            <h2 className="text-h3 font-semibold">Mission</h2>
            <p className="mt-2 text-small text-muted-foreground">
              To establish and enforce professional, ethical and operational standards among Bangladeshi education consultancy agencies working with Korean institutions — so that students receive honest counsel, universities receive reliable applications, and legitimate agencies are distinguishable from those that are not.
            </p>
          </Card>

          <Card>
            <h2 className="text-h3 font-semibold">Vision</h2>
            <p className="mt-2 text-small text-muted-foreground">
              A Bangladesh–Korea education corridor in which every student can verify who they are dealing with before they pay, every Korean institution can identify a credible local partner, and membership of KOBAEC is understood as a meaningful mark of accountability rather than a logo.
            </p>
          </Card>
        </div>

        {(showMemberCount || policyCount > 0) && (
          <dl className="mt-8 grid gap-6 border-y py-6 sm:grid-cols-2">
            {showMemberCount && (
              <div>
                <dt className="text-small text-muted-foreground">Active member agencies</dt>
                <dd className="mt-1 text-h1 font-semibold tabular-nums">{memberCount}</dd>
              </div>
            )}
            {policyCount > 0 && (
              <div>
                <dt className="text-small text-muted-foreground">Published policies in force</dt>
                <dd className="mt-1 text-h1 font-semibold tabular-nums">{policyCount}</dd>
              </div>
            )}
          </dl>
        )}
      </Section>

      <Section title="Standards, verification and enforcement" muted>
        <div className="grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x">
          {PILLARS.map(([title, body]) => (
            <div key={title} className="md:px-6 md:first:pl-0">
              <h3 className="text-h3 font-semibold">{title}</h3>
              <p className="mt-2 text-small text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Who can join">
        <div className="max-w-reading">
          <p className="text-body text-muted-foreground">
            Membership is open to registered Bangladeshi education consultancy agencies working on Korean admissions and visa processing.
          </p>

          <h3 className="mt-6 text-h3 font-semibold">Requirements</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-small text-muted-foreground">
            {REQUIREMENTS.map((req) => (
              <li key={req}>{req}</li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/apply" className={buttonClass()}>
              Apply for membership
            </Link>
            <Link href="/policies" className={buttonClass({ variant: "secondary" })}>
              Read the policies
            </Link>
            {activeExecutives > 0 && (
              <Link href="/executive-committee" className={buttonClass({ variant: "ghost" })}>
                Executive committee
              </Link>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
