import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { verifySchema } from "@/lib/validations";
import {
  Container,
  PageHeader,
  VerifyForm,
  VerifyResult,
  Notice,
  Card,
  buttonClass,
} from "@/components/kit";
import type { VerifyState } from "@/components/kit";

export const metadata: Metadata = {
  title: "Verify a member agency",
  description:
    "Confirm whether an education consultancy agency holds current KOBAEC membership. Enter the membership ID to see live status, good standing and expiry.",
};

// Verification must never be served stale — a suspension has to show immediately.
export const dynamic = "force-dynamic";

type LookupAgency = Awaited<ReturnType<typeof lookupMember>>;

async function lookupMember(membershipId: string) {
  return prisma.agency.findFirst({
    where: { membershipId, deletedAt: null },
    select: {
      id: true,
      slug: true,
      name: true,
      city: true,
      membershipId: true,
      status: true,
      standingStatus: true,
      isPubliclyListed: true,
      memberships: {
        where: { deletedAt: null },
        orderBy: { expiryDate: "desc" },
        take: 1,
        select: { expiryDate: true, status: true },
      },
    },
  });
}

function mapVerifyState(agency: NonNullable<LookupAgency>): VerifyState {
  if (agency.status === "TERMINATED") return "terminated";
  if (agency.status === "SUSPENDED") return "suspended";

  const latestMembership = agency.memberships[0];
  const isExpired =
    agency.status === "EXPIRED" ||
    (agency.status !== "ACTIVE" &&
      Boolean(latestMembership?.expiryDate && latestMembership.expiryDate < new Date()));

  if (isExpired) return "expired";
  if (agency.status === "ACTIVE" && agency.standingStatus === "GOOD_STANDING") {
    return "good";
  }
  return "attention";
}

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const raw = params.id?.trim().toUpperCase();
  const checkedAt = new Date();

  let result: LookupAgency = null;
  let searched = false;
  let inputError: string | null = null;
  let systemError = false;

  if (raw) {
    searched = true;
    const parsed = verifySchema.safeParse({ membershipId: raw });
    if (!parsed.success) {
      inputError = parsed.error.issues[0]?.message ?? "Invalid membership ID";
    } else {
      try {
        result = await lookupMember(parsed.data.membershipId);
      } catch (err) {
        console.error("[verify] membership lookup failed", err);
        systemError = true;
      }
    }
  }

  const verifyState: VerifyState | null = !searched || inputError
    ? null
    : systemError
      ? "error"
      : !result
        ? "not-found"
        : mapVerifyState(result);

  return (
    <Container className="py-12 md:py-16">
      <div className="max-w-reading">
        <PageHeader
          title="Verify a KOBAEC member agency"
          description="Enter the agency's membership ID exactly as printed on its certificate or office display."
        />

        <div className="mt-8">
          <VerifyForm defaultValue={raw} name="id" />
        </div>

        {inputError && (
          <div className="mt-6 max-w-form">
            <Notice tone="warning" title="Check the membership ID">
              {inputError}
            </Notice>
          </div>
        )}

        {verifyState && (
          <div className="mt-8">
            <VerifyResult
              state={verifyState}
              checkedAt={checkedAt}
              agency={
                result && verifyState !== "error"
                  ? {
                      name: result.name,
                      membershipId: result.membershipId ?? raw ?? "",
                      city: result.city,
                      validUntil: result.memberships[0]?.expiryDate,
                      goodStanding: result.standingStatus,
                    }
                  : undefined
              }
              actions={
                <>
                  {result?.isPubliclyListed && (
                    <Link
                      href={`/members/${result.slug}`}
                      className={buttonClass({ variant: "secondary", size: "sm" })}
                    >
                      View public profile
                    </Link>
                  )}
                  <Link
                    href="/contact?subject=verification"
                    className={buttonClass({ variant: "ghost", size: "sm" })}
                  >
                    Report a concern
                  </Link>
                </>
              }
            />
          </div>
        )}

        <Card className="mt-10">
          <h2 className="text-h3 font-semibold">How to use this check</h2>
          <ul className="mt-3 grid gap-2 text-small text-muted-foreground">
            <li>
              <strong className="text-foreground">Check before you pay.</strong> Membership can be suspended or terminated at any time. Confirm live status on the day you transact rather than relying on a screenshot.
            </li>
            <li>
              <strong className="text-foreground">Match the agency name.</strong> A membership ID belongs to one registered agency. If the name shown here differs from the agency you are dealing with, contact KOBAEC.
            </li>
            <li>
              <strong className="text-foreground">No result is meaningful.</strong> An unrecognised ID means the agency is not confirmed as a KOBAEC member under that number.
            </li>
          </ul>
          <p className="mt-4 text-small text-muted-foreground">
            Something looks wrong?{" "}
            <Link href="/contact?subject=verification" className="font-medium text-primary underline underline-offset-4">
              Report it to the secretariat
            </Link>
            .
          </p>
        </Card>
      </div>
    </Container>
  );
}
