import Link from "next/link";
import { unstable_cache } from "next/cache";
import { Target, Eye, Scale, Users, ShieldCheck, GraduationCap } from "lucide-react";

import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/page-header";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "About us",
  description:
    "KOBAEC is the association of Bangladeshi education consultancy agencies working on Korean university admission, application processing and visa services.",
  path: "/about",
});

export const revalidate = 3600;

const getAboutCounts = unstable_cache(
  () =>
    Promise.all([
      prisma.agency.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      prisma.policy.count({
        where: { deletedAt: null, isPublic: true, versions: { some: { status: "PUBLISHED" } } },
      }),
    ]),
  ["public-about-counts"],
  { revalidate: 3600, tags: ["members", "policies"] },
);

export default async function AboutPage() {
  const [memberCount, policyCount] = await getAboutCounts();

  return (
    <>
      <section className="border-b border-border bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-300">
            About the association
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Korea Bangladesh Education Council
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
            KOBAEC is a membership association of Bangladeshi education consultancy
            agencies that work with students seeking admission to universities in the
            Republic of Korea — covering programme selection, application processing and
            visa documentation.
          </p>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            The association exists because the consultancy market between Bangladesh and
            Korea has grown faster than any shared standard of practice. Students commit
            substantial family savings on the strength of an agency&apos;s word, and until
            now there has been no reliable way to check that word. KOBAEC member agencies
            operate under published policies, accept a binding code of conduct, and remain
            subject to a formal complaints and disciplinary process.
          </p>
          </div>
        </div>
      </section>

      {/* ── Mission & vision ────────────────────────────────────────────── */}
      <section id="mission" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardContent className="p-7">
              <span className="mb-4 inline-flex rounded-lg bg-brand-100 p-2.5 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
                <Target className="size-5" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold">Mission</h2>
              <p className="mt-2.5 leading-relaxed text-muted-foreground">
                To establish and enforce professional, ethical and operational standards
                among Bangladeshi education consultancy agencies working with Korean
                institutions — so that students receive honest counsel, universities
                receive reliable applications, and legitimate agencies are distinguishable
                from those that are not.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-7">
              <span className="mb-4 inline-flex rounded-lg bg-brand-100 p-2.5 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
                <Eye className="size-5" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold">Vision</h2>
              <p className="mt-2.5 leading-relaxed text-muted-foreground">
                A Bangladesh–Korea education corridor in which every student can verify
                who they are dealing with before they pay, every Korean institution can
                identify a credible local partner, and membership of KOBAEC is understood
                as a meaningful mark of accountability rather than a logo.
              </p>
            </CardContent>
          </Card>
        </div>

        {(memberCount >= 10 || policyCount > 0) && (
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {memberCount >= 10 && (
              <Figure value={memberCount} label="Active member agencies" />
            )}
            {policyCount > 0 && (
              <Figure value={policyCount} label="Published policies in force" />
            )}
          </div>
        )}
      </section>

      {/* ── What KOBAEC does ────────────────────────────────────────────── */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <SectionHeading
            eyebrow="What the association does"
            title="Standards, verification and enforcement"
          />

          <div className="grid gap-5 md:grid-cols-3">
            <Pillar
              icon={Scale}
              title="Sets standards"
              body="The executive committee adopts and maintains the policies governing recruitment, advertising, document handling, financial conduct and student transfer. Every version is archived; nothing is silently rewritten."
            />
            <Pillar
              icon={ShieldCheck}
              title="Verifies membership"
              body="Each member holds a unique membership ID that any student, parent or university can check against live status and good standing — before money changes hands, not after."
            />
            <Pillar
              icon={Users}
              title="Enforces conduct"
              body="Complaints follow a defined process with evidence, response, hearing and written decision. Outcomes are recorded permanently and can include suspension or termination."
            />
          </div>
        </div>
      </section>

      {/* ── Membership ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <SectionHeading
          eyebrow="Membership"
          title="Who can join"
          description="Membership is open to registered Bangladeshi education consultancy agencies working on Korean admissions and visa processing."
        />

        <Card>
          <CardContent className="p-7">
            <h3 className="font-semibold">Requirements</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-3">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                A valid Bangladeshi trade licence and, where applicable, company
                registration and TIN.
              </li>
              <li className="flex gap-3">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                A verifiable physical office that students can visit.
              </li>
              <li className="flex gap-3">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                An identified owner who accepts responsibility for the agency&apos;s
                conduct and staff.
              </li>
              <li className="flex gap-3">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Acceptance of all KOBAEC policies, including future published versions.
              </li>
              <li className="flex gap-3">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                No unresolved history of document fraud or financial harm to students.
              </li>
            </ul>

            <div className="mt-7 flex flex-wrap gap-3 border-t border-border pt-6">
              <Button asChild>
                <Link href="/apply">Apply for membership</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/policies">Read the policies</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/executive-committee">Meet the executive committee</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}

function Figure({ value, label }: { value: number | string; label: string }) {
  return (
    <Card>
      <CardContent className="p-5 text-center">
        <p className="text-3xl font-bold tabular-nums">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}

function Pillar({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ElementType;
  title: string;
  body: string;
}) {
  return (
    <Card className="h-full">
      <CardContent className="p-6">
        <span className="mb-3 inline-flex rounded-lg bg-brand-100 p-2 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}
