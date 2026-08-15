import type { SystemRole } from "@prisma/client";

/**
 * ─────────────────────────────────────────────────────────────────────────
 * KOBAEC permission catalogue
 * ─────────────────────────────────────────────────────────────────────────
 * Every server-side capability check resolves to one of these keys.
 *
 * Resolution order (see `resolvePermissions`):
 *   1. SUPER_ADMIN  → all permissions, always. Cannot be restricted.
 *   2. Role baseline → ROLE_BASELINE[systemRole]
 *   3. Executive position grants (additive)
 *   4. Per-user PermissionGrant rows: granted=true adds, granted=false denies
 *   5. Explicit denies always beat allows.
 *
 * Agency-scoped permissions (AGENCY_OWNER / AGENCY_STAFF) additionally
 * require an ownership check — holding "agency.staff.manage" only ever
 * applies to the caller's own agency. Never trust the key alone.
 */

export const PERMISSIONS = {
  // ── Members & applications ──────────────────────────────────────────────
  "members.view": { module: "members", label: "View member agencies" },
  "members.create": { module: "members", label: "Create member agencies" },
  "members.edit": { module: "members", label: "Edit member agencies" },
  "members.suspend": { module: "members", label: "Suspend members" },
  "members.terminate": { module: "members", label: "Terminate memberships" },
  "members.reinstate": { module: "members", label: "Reinstate members" },
  "members.standing.override": {
    module: "members",
    label: "Override good-standing status",
  },
  "members.export": { module: "members", label: "Export member data" },

  "applications.view": { module: "applications", label: "View applications" },
  "applications.review": { module: "applications", label: "Review applications" },
  "applications.approve": { module: "applications", label: "Approve applications" },
  "applications.reject": { module: "applications", label: "Reject applications" },

  // ── Policies ────────────────────────────────────────────────────────────
  "policies.view": { module: "policies", label: "View policies" },
  "policies.create": { module: "policies", label: "Create policies" },
  "policies.edit": { module: "policies", label: "Edit draft policies" },
  "policies.publish": { module: "policies", label: "Publish policy versions" },
  "policies.archive": { module: "policies", label: "Archive policies" },
  "policies.acceptance.view": {
    module: "policies",
    label: "View acceptance tracking",
  },
  "policies.accept": { module: "policies", label: "Accept policies on behalf of an agency" },

  // ── Announcements ───────────────────────────────────────────────────────
  "announcements.view": { module: "announcements", label: "View announcements" },
  "announcements.create": { module: "announcements", label: "Create announcements" },
  "announcements.publish": { module: "announcements", label: "Publish announcements" },
  "announcements.delete": { module: "announcements", label: "Delete announcements" },

  // ── Documents ───────────────────────────────────────────────────────────
  "documents.view": { module: "documents", label: "View document library" },
  "documents.upload": { module: "documents", label: "Upload documents" },
  "documents.delete": { module: "documents", label: "Delete documents" },
  "documents.restricted.view": {
    module: "documents",
    label: "View restricted documents",
  },

  // ── Messaging & discussions ─────────────────────────────────────────────
  "messages.send": { module: "messages", label: "Send messages" },
  "messages.broadcast": { module: "messages", label: "Message all members" },
  "discussions.post": { module: "discussions", label: "Create discussion posts" },
  "discussions.moderate": { module: "discussions", label: "Moderate discussions" },

  // ── Complaints & discipline ─────────────────────────────────────────────
  "complaints.submit": { module: "complaints", label: "Submit complaints" },
  "complaints.view.own": { module: "complaints", label: "View own complaints" },
  "complaints.view.all": { module: "complaints", label: "View all complaints" },
  "complaints.manage": { module: "complaints", label: "Manage complaint workflow" },
  "complaints.decide": { module: "complaints", label: "Issue complaint decisions" },
  "disciplinary.view": { module: "disciplinary", label: "View disciplinary records" },
  "disciplinary.issue": { module: "disciplinary", label: "Issue disciplinary actions" },
  "appeals.submit": { module: "appeals", label: "Submit appeals" },
  "appeals.decide": { module: "appeals", label: "Decide appeals" },

  // ── Meetings & voting ───────────────────────────────────────────────────
  "meetings.view": { module: "meetings", label: "View meetings" },
  "meetings.manage": { module: "meetings", label: "Create and manage meetings" },
  "meetings.minutes.publish": { module: "meetings", label: "Publish meeting minutes" },
  "votes.view": { module: "votes", label: "View votes" },
  "votes.cast": { module: "votes", label: "Cast votes" },
  "votes.manage": { module: "votes", label: "Create and manage votes" },
  "votes.results.view": { module: "votes", label: "View restricted vote results" },

  // ── Knowledge centre ────────────────────────────────────────────────────
  "universities.view": { module: "universities", label: "View university database" },
  "universities.manage": { module: "universities", label: "Manage university database" },
  "universities.notes.view": {
    module: "universities",
    label: "View internal university notes",
  },
  "visa.view": { module: "visa", label: "View visa knowledge centre" },
  "visa.manage": { module: "visa", label: "Manage visa knowledge centre" },

  // ── Membership lifecycle ────────────────────────────────────────────────
  "membership.renew": { module: "membership", label: "Submit renewal applications" },
  "membership.renewal.approve": {
    module: "membership",
    label: "Approve renewals",
  },
  "payments.view": { module: "payments", label: "View payments" },
  "payments.verify": { module: "payments", label: "Verify payments" },
  "finance.view": { module: "finance", label: "View the finance ledger" },
  "finance.manage": { module: "finance", label: "Record income and expenses" },
  "finance.export": { module: "finance", label: "Export financial records" },
  "certificates.issue": { module: "membership", label: "Issue membership certificates" },

  // ── Agency self-service ─────────────────────────────────────────────────
  "agency.profile.edit": { module: "agency", label: "Edit own agency profile" },
  "agency.staff.manage": { module: "agency", label: "Manage own agency staff" },
  "agency.documents.upload": { module: "agency", label: "Upload own agency documents" },

  // ── Administration ──────────────────────────────────────────────────────
  "users.view": { module: "users", label: "View system users" },
  "users.manage": { module: "users", label: "Create and edit system users" },
  "roles.assign": { module: "users", label: "Assign system roles" },
  "permissions.manage": { module: "users", label: "Manage permission grants" },
  "executive.manage": { module: "users", label: "Manage executive committee" },
  "settings.view": { module: "settings", label: "View system settings" },
  "settings.manage": { module: "settings", label: "Change system settings" },
  "reports.view": { module: "reports", label: "View reports" },
  "reports.export": { module: "reports", label: "Export reports" },
  "audit.view": { module: "audit", label: "View audit logs" },
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

/**
 * Baseline permissions granted purely by system role.
 * SUPER_ADMIN is intentionally absent — it short-circuits to "everything".
 */
export const ROLE_BASELINE: Record<SystemRole, PermissionKey[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,

  ADMIN: [
    "members.view",
    "members.edit",
    "members.export",
    "applications.view",
    "applications.review",
    "policies.view",
    "policies.acceptance.view",
    "announcements.view",
    "announcements.create",
    "documents.view",
    "documents.upload",
    "documents.restricted.view",
    "messages.send",
    "discussions.post",
    "discussions.moderate",
    "complaints.view.all",
    "complaints.manage",
    "disciplinary.view",
    "meetings.view",
    "meetings.manage",
    "votes.view",
    "votes.manage",
    "universities.view",
    "universities.manage",
    "universities.notes.view",
    "visa.view",
    "visa.manage",
    "payments.view",
    "finance.view",
    "finance.manage",
    "finance.export",
    "reports.view",
    "users.view",
  ],

  EXECUTIVE: [
    "members.view",
    "applications.view",
    "applications.review",
    "policies.view",
    "policies.acceptance.view",
    "announcements.view",
    "documents.view",
    "documents.restricted.view",
    "messages.send",
    "discussions.post",
    "complaints.view.all",
    "disciplinary.view",
    "meetings.view",
    "votes.view",
    "votes.cast",
    "universities.view",
    "universities.notes.view",
    "visa.view",
    "finance.view",
    "reports.view",
  ],

  AGENCY_OWNER: [
    "policies.view",
    "policies.accept",
    "announcements.view",
    "documents.view",
    "messages.send",
    "discussions.post",
    "complaints.submit",
    "complaints.view.own",
    "appeals.submit",
    "meetings.view",
    "votes.view",
    "votes.cast",
    "universities.view",
    "visa.view",
    "membership.renew",
    "agency.profile.edit",
    "agency.staff.manage",
    "agency.documents.upload",
  ],

  AGENCY_STAFF: [
    "policies.view",
    "announcements.view",
    "documents.view",
    "messages.send",
    "discussions.post",
    "meetings.view",
    "votes.view",
    "universities.view",
    "visa.view",
  ],
};

/** Roles that operate the KOBAEC back office (as opposed to member agencies). */
export const STAFF_ROLES: SystemRole[] = ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"];

/** Roles for which two-factor authentication is mandatory. */
export const REQUIRE_2FA_ROLES: SystemRole[] = ["SUPER_ADMIN", "ADMIN", "EXECUTIVE"];

export function isStaffRole(role: SystemRole): boolean {
  return STAFF_ROLES.includes(role);
}

export function requires2FA(role: SystemRole): boolean {
  return REQUIRE_2FA_ROLES.includes(role);
}

/**
 * Combines role baseline, executive-position grants and per-user grants
 * into the effective permission set.
 */
export function resolvePermissions(input: {
  systemRole: SystemRole;
  positionGrants?: { key: string; granted: boolean }[];
  userGrants?: { key: string; granted: boolean }[];
}): Set<PermissionKey> {
  if (input.systemRole === "SUPER_ADMIN") {
    return new Set(ALL_PERMISSIONS);
  }

  const effective = new Set<PermissionKey>(ROLE_BASELINE[input.systemRole]);
  const denied = new Set<string>();

  for (const g of input.positionGrants ?? []) {
    if (g.granted) effective.add(g.key as PermissionKey);
    else denied.add(g.key);
  }

  // Per-user grants are evaluated last so an individual override wins
  // over anything inherited from the position.
  for (const g of input.userGrants ?? []) {
    if (g.granted) {
      effective.add(g.key as PermissionKey);
      denied.delete(g.key);
    } else {
      denied.add(g.key);
    }
  }

  for (const key of denied) effective.delete(key as PermissionKey);
  return effective;
}
