import type { Prisma } from "@prisma/client";

import type { CurrentUser } from "@/lib/session";

/**
 * ─────────────────────────────────────────────────────────────────────────
 * Complaint visibility
 * ─────────────────────────────────────────────────────────────────────────
 * Complaint material is the most sensitive data in the platform: allegations
 * about named businesses, often before anything is proven. Access is decided
 * here and nowhere else, so there is one rule to audit rather than a rule per
 * page.
 *
 * Four ways to see a complaint:
 *   1. SUPER_ADMIN — always.
 *   2. `complaints.manage` — the handling team.
 *   3. Explicitly assigned to it (`assignedToId`).
 *   4. Being a party: the complainant agency or the respondent agency.
 *
 * `complaints.view.all` grants the *list* view for oversight, but not
 * internal notes or evidence — those need handler rights or party status.
 */

export type ComplaintRole = "SUPER_ADMIN" | "HANDLER" | "COMPLAINANT" | "RESPONDENT" | "OBSERVER" | "NONE";

export function complaintRole(
  user: CurrentUser,
  complaint: {
    complainantAgencyId: string | null;
    respondentAgencyId: string | null;
    assignedToId: string | null;
  },
): ComplaintRole {
  if (user.systemRole === "SUPER_ADMIN") return "SUPER_ADMIN";
  if (complaint.assignedToId === user.id) return "HANDLER";
  if (user.permissions.has("complaints.manage")) return "HANDLER";

  if (user.agencyId) {
    if (complaint.complainantAgencyId === user.agencyId) return "COMPLAINANT";
    if (complaint.respondentAgencyId === user.agencyId) return "RESPONDENT";
  }

  if (user.permissions.has("complaints.view.all")) return "OBSERVER";
  return "NONE";
}

export function canViewComplaint(role: ComplaintRole): boolean {
  return role !== "NONE";
}

/** Internal notes are the handling team's working record, not correspondence. */
export function canViewInternalNotes(role: ComplaintRole): boolean {
  return role === "SUPER_ADMIN" || role === "HANDLER";
}

/** Evidence is restricted to the parties and the handling team. */
export function canViewEvidence(role: ComplaintRole): boolean {
  return role !== "NONE" && role !== "OBSERVER";
}

/** Only parties and handlers may add to the record. */
export function canRespond(role: ComplaintRole): boolean {
  return role !== "NONE" && role !== "OBSERVER";
}

export function canManageWorkflow(role: ComplaintRole): boolean {
  return role === "SUPER_ADMIN" || role === "HANDLER";
}

/**
 * Prisma filter restricting a complaint list to what the caller may see.
 * Applied at query time so restricted rows are never loaded, not merely hidden.
 */
export function complaintScopeFilter(user: CurrentUser): Prisma.ComplaintWhereInput {
  if (
    user.systemRole === "SUPER_ADMIN" ||
    user.permissions.has("complaints.view.all") ||
    user.permissions.has("complaints.manage")
  ) {
    return {};
  }

  if (user.agencyId) {
    return {
      OR: [
        { complainantAgencyId: user.agencyId },
        { respondentAgencyId: user.agencyId },
        { assignedToId: user.id },
      ],
    };
  }

  return { assignedToId: user.id };
}

/**
 * The complaint workflow, in order. Each state declares what may follow it, so
 * the UI and the server agree on what is legal — a complaint cannot jump from
 * SUBMITTED straight to RESOLVED without an investigation on record.
 */
export const COMPLAINT_TRANSITIONS: Record<string, string[]> = {
  SUBMITTED: ["UNDER_REVIEW", "DISMISSED"],
  UNDER_REVIEW: ["EVIDENCE_REQUESTED", "INVESTIGATION", "DISMISSED"],
  EVIDENCE_REQUESTED: ["INVESTIGATION", "UNDER_REVIEW", "DISMISSED"],
  INVESTIGATION: ["HEARING", "DECISION_PENDING", "DISMISSED"],
  HEARING: ["DECISION_PENDING"],
  DECISION_PENDING: ["RESOLVED", "DISMISSED"],
  RESOLVED: ["CLOSED"],
  DISMISSED: ["CLOSED"],
  CLOSED: [],
};

export function canTransition(from: string, to: string): boolean {
  return COMPLAINT_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Human explanation of each state, shown to whichever party is reading. */
export const COMPLAINT_STATE_GUIDANCE: Record<string, string> = {
  SUBMITTED:
    "Received by the secretariat. It will be acknowledged within five working days and screened for scope.",
  UNDER_REVIEW:
    "The secretariat is establishing whether the complaint falls within KOBAEC's remit and what response is required.",
  EVIDENCE_REQUESTED:
    "Further evidence has been requested. The complaint cannot progress until it is supplied.",
  INVESTIGATION:
    "Under active investigation. Both parties have been given the substance of the complaint and an opportunity to respond.",
  HEARING:
    "A hearing has been scheduled before the executive committee because the facts are disputed.",
  DECISION_PENDING:
    "Evidence gathering is complete. A written decision is being prepared.",
  RESOLVED:
    "A decision has been issued. Any disciplinary action is recorded separately and permanently.",
  DISMISSED:
    "The complaint was not upheld, or fell outside KOBAEC's remit. The reason is recorded below.",
  CLOSED: "This complaint is closed. The record is retained permanently.",
};
