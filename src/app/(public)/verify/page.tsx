import type { Metadata } from "next";
import Link from "next/link";
import {
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  Search,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { verifySchema } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { SectionHeading } from "@/components/shared/page-header";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatDate } from "@/lib/utils";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const query = params.id?.trim();

  return pageMetadata({
    title: query ? `Verification: ${query}` : "Verify a member agency",
    description:
      "Confirm whether an education consultancy agency holds current KOBAEC membership. Enter the membership ID to see live status, good standing and expiry.",
    path: "/verify",
    noIndex: Boolean(query),
  });
}

// Verification must never be served stale — a suspension has to show immediately.
export const dynamic = "force-dynamic";

type VerifyResult = Awaited<ReturnType<typeof lookupMember>>;

async function lookupMember(membershipId: string) {
  const agency = await prisma.agency.findFirst({
    where: { membershipId, deletedAt: null },
    select: {
      id: true,
      slug: true,
      name: true,
      city: true,
      membershipId: true,
      status: true,
      standingStatus: true,
      memberSince: true,
      isPubliclyListed: true,
      logoUrl: true,
      memberships: {
        where: { deletedAt: null },
        orderBy: { expiryDate: "desc" },
        take: 1,
        select: { expiryDate: true, type: true, status: true },
      },
    },
  });

  return agency;
}

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const raw = params.id?.trim();

  let result: VerifyResult = null;
  let searched = false;
  let inputError: string | null = null;

  if (raw) {
    searched = true;
    const parsed = verifySchema.safeParse({ membershipId: raw });
    if (!parsed.success) {
      inputError = parsed.error.issues[0]?.message ?? "Invalid membership ID";
    } else {
      result = await lookupMember(parsed.data.membershipId);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <SectionHeading
        eyebrow="Membership verification"
        title="Verify a KOBAEC member agency"
        description="Enter the agency's KOBAEC membership ID exactly as printed on its certificate, website or office display."
      />

      <div className="rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift">
        <div className="rounded-ds-photo bg-muted p-4 sm:p-5">
          <form method="get" className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="verify-membership-id"
                name="id"
                defaultValue={raw ?? ""}
                placeholder="KOBAEC-2026-001"
                aria-label="Membership ID"
                aria-invalid={Boolean(inputError)}
                className="h-12 rounded-full border-transparent bg-card pl-11 pr-4 font-mono uppercase shadow-ds-card hover:border-border focus-visible:border-ring"
                autoComplete="off"
                required
              />
            </div>
            <Button type="submit" size="lg" className="rounded-full px-6 shadow-ds-pill sm:w-auto">
              <ShieldCheck className="size-4" />
              Verify membership
            </Button>
          </form>

          {inputError && (
            <p className="mt-3 px-2 text-sm font-medium text-ds-danger-ink" role="alert">
              {inputError}
            </p>
          )}
        </div>
      </div>

      {searched && !inputError && <VerificationResult result={result} query={raw!} />}

      <div className="mt-8 rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-card">
        <div className="rounded-ds-photo bg-muted p-6">
          <h2 className="text-sm font-semibold">How to use this check</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">Before paying anything.</strong>{" "}
              Membership can be suspended or terminated at any time. Check on the day you
              transact, not on the strength of a screenshot.
            </li>
            <li>
              <strong className="text-foreground">Match the name.</strong> A valid
              membership ID belongs to one specific registered agency. If the name shown
              here differs from the agency you are dealing with, stop and contact KOBAEC.
            </li>
            <li>
              <strong className="text-foreground">No result is meaningful.</strong> An
              unrecognised ID means the agency is not a KOBAEC member under that number.
            </li>
          </ul>

          <p className="mt-4 text-sm text-muted-foreground">
            Something looks wrong?{" "}
            <Link href="/contact?subject=verification" className="font-medium text-primary hover:underline">
              Report it to the secretariat
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

function VerificationResult({
  result,
  query,
}: {
  result: VerifyResult;
  query: string;
}) {
  // ── Not found ───────────────────────────────────────────────────────────
  if (!result) {
    return (
      <div className="mt-6 rounded-ds-frame border border-danger/40 bg-card p-[7px] shadow-ds-lift">
        <div className="rounded-ds-photo bg-muted p-6">
          <div className="flex gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ds-danger-soft text-ds-danger-ink shadow-ds-card">
              <ShieldX className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-ds-danger-ink">
                Not verified
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                No KOBAEC member agency holds the membership ID{" "}
                <span className="font-mono font-medium text-foreground">{query}</span>.
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                This ID is not recognised. Check for typing errors, then treat any claim
                of KOBAEC membership under this number as unconfirmed.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm" className="rounded-full border-transparent bg-card shadow-ds-pill">
                  <Link href="/members">Browse the member directory</Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="rounded-full border-transparent bg-card shadow-ds-pill">
                  <Link href="/contact?subject=verification">Report a false claim</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const membership = result.memberships[0];
  const isActive = result.status === "ACTIVE";
  const isSuspended = result.status === "SUSPENDED";
  const isTerminated = result.status === "TERMINATED";
  const goodStanding = result.standingStatus === "GOOD_STANDING";
  const isVerifiedMember = isActive && goodStanding;

  const tone =
    isTerminated || isSuspended
      ? "danger"
      : isVerifiedMember
        ? "success"
        : "warning";

  const toneClasses = {
    success: "border-success/40",
    warning: "border-warning/40",
    danger: "border-danger/40",
  }[tone];

  const iconClasses = {
    success: "bg-ds-success-soft text-ds-success-ink",
    warning: "bg-ds-warning-soft text-ds-warning-ink",
    danger: "bg-ds-danger-soft text-ds-danger-ink",
  }[tone];

  const Icon = tone === "success" ? ShieldCheck : tone === "danger" ? ShieldX : ShieldAlert;

  return (
    <div className={`mt-6 rounded-ds-frame border bg-card p-[7px] shadow-ds-lift ${toneClasses}`}>
      <div className="rounded-ds-photo bg-muted p-6">
        <div className="flex flex-col gap-4 sm:flex-row">
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl shadow-ds-card ${iconClasses}`}>
            <Icon className="size-5" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {isVerifiedMember
                ? "Verified member"
                : isActive
                  ? "Active membership — standing under review"
                  : "Membership found — restricted status"}
            </p>
            <h2 className="mt-0.5 text-xl font-semibold">{result.name}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{result.city}, Bangladesh</p>

            {/* Suspension and termination are stated plainly, not buried in a badge. */}
            {isSuspended && (
              <Alert variant="destructive" className="mt-4" title="This membership is suspended">
                The agency is currently suspended from KOBAEC and is not authorised to
                represent itself as a member in good standing. Contact the secretariat
                before proceeding with any transaction.
              </Alert>
            )}

            {isTerminated && (
              <Alert variant="destructive" className="mt-4" title="This membership has been terminated">
                The agency is no longer a KOBAEC member. Any current claim of membership
                is not valid.
              </Alert>
            )}

            {isActive && !goodStanding && (
              <Alert variant="warning" className="mt-4" title="Membership active, standing under review">
                This agency holds active membership but is not currently recorded in good
                standing. Contact the secretariat if you need detail before transacting.
              </Alert>
            )}

            <dl className="mt-5 grid gap-x-6 gap-y-4 rounded-ds-card bg-card p-5 shadow-ds-card sm:grid-cols-2">
              <Detail label="Membership ID">
                <span className="font-mono font-medium">{result.membershipId}</span>
              </Detail>
              <Detail label="Membership status">
                <StatusBadge status={result.status} />
              </Detail>
              <Detail label="Good standing">
                <StatusBadge status={result.standingStatus} />
              </Detail>
              <Detail label="Membership type">
                {membership?.type ? (
                  <StatusBadge status={membership.type} showIcon={false} />
                ) : (
                  "—"
                )}
              </Detail>
              <Detail label="Member since">
                {result.memberSince ? formatDate(result.memberSince, { month: "long", year: "numeric" }) : "—"}
              </Detail>
              <Detail label="Valid until">
                {membership?.expiryDate ? formatDate(membership.expiryDate) : "—"}
              </Detail>
            </dl>

            <div className="mt-5 flex flex-wrap items-center gap-2 pt-1">
              {result.isPubliclyListed && (
                <Button asChild variant="outline" size="sm" className="rounded-full border-transparent bg-card shadow-ds-pill">
                  <Link href={`/members/${result.slug}`}>
                    View public profile
                    <ExternalLink className="size-3.5" />
                  </Link>
                </Button>
              )}
              <Button asChild variant="ghost" size="sm" className="rounded-full">
                <Link href="/contact?subject=verification">
                  <AlertTriangle className="size-3.5" />
                  Report a discrepancy
                </Link>
              </Button>
              <p className="ml-auto text-xs text-muted-foreground">
                Checked {formatDate(new Date(), { day: "numeric", month: "short", year: "numeric" })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}
