import type { StandingStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

/**
 * ─────────────────────────────────────────────────────────────────────────
 * Good-standing engine
 * ─────────────────────────────────────────────────────────────────────────
 * An agency is in GOOD_STANDING when every enabled check passes:
 *
 *   MEMBERSHIP_ACTIVE   — an active, unexpired membership term exists
 *   FEE_PAID            — the current term's fee is settled
 *   DOCUMENTS_VALID     — no required document missing, rejected or expired
 *   POLICIES_ACCEPTED   — every published policy version that requires
 *                         acknowledgement has been accepted by this agency
 *   NOT_SUSPENDED       — the agency is not suspended or terminated
 *   NO_CRITICAL_ACTION  — no active suspension/termination disciplinary action
 *
 * Individual checks can be switched off in system settings, which is why the
 * result is recomputed rather than stored as a single boolean. Admins may pin
 * a status via `standingOverride`, in which case the engine records what it
 * *would* have said but leaves the stored status alone.
 */

export const STANDING_CHECKS = {
  MEMBERSHIP_ACTIVE: "Membership is active and unexpired",
  FEE_PAID: "Membership fee is paid",
  DOCUMENTS_VALID: "Required documents are valid",
  POLICIES_ACCEPTED: "Required policies are accepted",
  NOT_SUSPENDED: "Agency is not suspended",
  NO_CRITICAL_ACTION: "No unresolved critical disciplinary action",
} as const;

export type StandingCheckKey = keyof typeof STANDING_CHECKS;

/** Documents every active member must hold in a verified, unexpired state. */
export const REQUIRED_DOCUMENT_TYPES = [
  "TRADE_LICENSE",
  "TIN_CERTIFICATE",
  "OWNER_NID",
] as const;

export type StandingResult = {
  standing: StandingStatus;
  passed: StandingCheckKey[];
  failed: StandingCheckKey[];
  detail: Record<string, { passed: boolean; note: string }>;
  overridden: boolean;
};

export async function evaluateStanding(agencyId: string): Promise<StandingResult> {
  const [settings, agency] = await Promise.all([
    getSettings([
      "standing.requireFeePaid",
      "standing.requireDocumentsValid",
      "standing.requirePoliciesAccepted",
      "standing.requireNoCriticalDiscipline",
    ]),
    prisma.agency.findUnique({
      where: { id: agencyId },
      select: {
        id: true,
        status: true,
        standingOverride: true,
        memberships: {
          where: { deletedAt: null },
          orderBy: { expiryDate: "desc" },
          take: 1,
          select: { status: true, expiryDate: true, feePaid: true },
        },
        documents: {
          where: { deletedAt: null },
          select: { type: true, status: true, expiryDate: true },
        },
        disciplinaryActions: {
          where: {
            status: "ACTIVE",
            type: { in: ["TEMPORARY_SUSPENSION", "MEMBERSHIP_TERMINATION"] },
          },
          select: { id: true },
        },
        policyAcceptances: { select: { policyVersionId: true } },
      },
    }),
  ]);

  if (!agency) throw new Error(`Agency ${agencyId} not found`);

  const detail: StandingResult["detail"] = {};
  const now = new Date();

  // ── MEMBERSHIP_ACTIVE ───────────────────────────────────────────────────
  const membership = agency.memberships[0];
  const membershipActive =
    Boolean(membership) &&
    membership.status === "ACTIVE" &&
    membership.expiryDate > now;
  detail.MEMBERSHIP_ACTIVE = {
    passed: membershipActive,
    note: !membership
      ? "No membership term on record"
      : membership.expiryDate <= now
        ? `Expired ${membership.expiryDate.toISOString().slice(0, 10)}`
        : `Active until ${membership.expiryDate.toISOString().slice(0, 10)}`,
  };

  // ── FEE_PAID ────────────────────────────────────────────────────────────
  if (settings["standing.requireFeePaid"]) {
    const feePaid = Boolean(membership?.feePaid);
    detail.FEE_PAID = {
      passed: feePaid,
      note: feePaid ? "Fee settled" : "Current term fee outstanding",
    };
  }

  // ── DOCUMENTS_VALID ─────────────────────────────────────────────────────
  if (settings["standing.requireDocumentsValid"]) {
    const problems: string[] = [];
    for (const type of REQUIRED_DOCUMENT_TYPES) {
      const docs = agency.documents.filter((d) => d.type === type);
      const valid = docs.find(
        (d) =>
          d.status === "VERIFIED" && (!d.expiryDate || d.expiryDate > now),
      );
      if (!valid) {
        problems.push(
          docs.length === 0
            ? `${type} missing`
            : `${type} not verified or expired`,
        );
      }
    }
    detail.DOCUMENTS_VALID = {
      passed: problems.length === 0,
      note: problems.length === 0 ? "All required documents valid" : problems.join("; "),
    };
  }

  // ── POLICIES_ACCEPTED ───────────────────────────────────────────────────
  if (settings["standing.requirePoliciesAccepted"]) {
    const required = await prisma.policyVersion.findMany({
      where: {
        status: "PUBLISHED",
        requiresAcknowledgement: true,
        policy: { deletedAt: null },
      },
      select: { id: true, policy: { select: { title: true } } },
    });
    const acceptedIds = new Set(
      agency.policyAcceptances.map((a) => a.policyVersionId),
    );
    const pending = required.filter((v) => !acceptedIds.has(v.id));
    detail.POLICIES_ACCEPTED = {
      passed: pending.length === 0,
      note:
        pending.length === 0
          ? "All required policies accepted"
          : `${pending.length} pending: ${pending
              .slice(0, 3)
              .map((p) => p.policy.title)
              .join(", ")}${pending.length > 3 ? "…" : ""}`,
    };
  }

  // ── NOT_SUSPENDED ───────────────────────────────────────────────────────
  const notSuspended =
    agency.status !== "SUSPENDED" && agency.status !== "TERMINATED";
  detail.NOT_SUSPENDED = {
    passed: notSuspended,
    note: notSuspended ? "Agency in normal status" : `Agency is ${agency.status}`,
  };

  // ── NO_CRITICAL_ACTION ──────────────────────────────────────────────────
  if (settings["standing.requireNoCriticalDiscipline"]) {
    const open = agency.disciplinaryActions.length;
    detail.NO_CRITICAL_ACTION = {
      passed: open === 0,
      note: open === 0 ? "No active critical action" : `${open} active critical action(s)`,
    };
  }

  const passed = (Object.keys(detail) as StandingCheckKey[]).filter(
    (k) => detail[k].passed,
  );
  const failed = (Object.keys(detail) as StandingCheckKey[]).filter(
    (k) => !detail[k].passed,
  );

  return {
    standing: deriveStatus(agency.status, failed),
    passed,
    failed,
    detail,
    overridden: agency.standingOverride,
  };
}

function deriveStatus(
  agencyStatus: string,
  failed: StandingCheckKey[],
): StandingStatus {
  if (agencyStatus === "TERMINATED") return "TERMINATED";
  if (agencyStatus === "SUSPENDED") return "SUSPENDED";
  if (failed.length === 0) return "GOOD_STANDING";
  if (failed.includes("NO_CRITICAL_ACTION") || failed.includes("MEMBERSHIP_ACTIVE")) {
    return "UNDER_REVIEW";
  }
  return "ATTENTION_REQUIRED";
}

/**
 * Recomputes standing, persists it (unless pinned by an admin) and writes a
 * snapshot so the compliance history is auditable.
 */
export async function recomputeStanding(agencyId: string): Promise<StandingResult> {
  const result = await evaluateStanding(agencyId);

  await prisma.complianceSnapshot.create({
    data: {
      agencyId,
      standing: result.standing,
      failedChecks: result.failed,
      detail: result.detail as never,
    },
  });

  if (!result.overridden) {
    await prisma.agency.update({
      where: { id: agencyId },
      data: {
        standingStatus: result.standing,
        standingComputedAt: new Date(),
      },
    });
  } else {
    await prisma.agency.update({
      where: { id: agencyId },
      data: { standingComputedAt: new Date() },
    });
  }

  return result;
}

/** Batch recompute — intended for a nightly cron route. */
export async function recomputeAllStandings(): Promise<{
  processed: number;
  changed: number;
}> {
  const agencies = await prisma.agency.findMany({
    where: { deletedAt: null, status: { not: "TERMINATED" } },
    select: { id: true, standingStatus: true },
  });

  let changed = 0;
  for (const agency of agencies) {
    const result = await recomputeStanding(agency.id);
    if (result.standing !== agency.standingStatus && !result.overridden) {
      changed += 1;
    }
  }

  return { processed: agencies.length, changed };
}
