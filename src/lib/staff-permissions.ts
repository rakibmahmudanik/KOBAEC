/**
 * Agency-scoped capabilities an owner may delegate to staff.
 *
 * Deliberately excludes anything that binds the agency: accepting policies,
 * editing the agency profile, filing complaints, casting ballots and
 * submitting renewals stay with the owner. A staff member should be able to do
 * the day's work without being able to commit the business.
 *
 * Lives here rather than in actions/staff.ts because a "use server" module may
 * only export async functions.
 */
export const STAFF_PERMISSIONS = [
  { key: "view_policies", label: "Read KOBAEC policies" },
  { key: "view_announcements", label: "Read announcements" },
  { key: "view_documents", label: "Download the document library" },
  { key: "post_discussions", label: "Post in member discussions" },
  { key: "view_meetings", label: "See meetings and agendas" },
  { key: "view_universities", label: "Use the university database" },
  { key: "view_visa", label: "Use the visa knowledge centre" },
  { key: "register_students", label: "Register students" },
] as const;

export type StaffPermissionKey = (typeof STAFF_PERMISSIONS)[number]["key"];

export const STAFF_ROLES = [
  "MANAGER",
  "CONSULTANT",
  "DOCUMENTATION_OFFICER",
  "ADMISSION_OFFICER",
  "FINANCE_STAFF",
] as const;

export function staffPermissionLabel(key: string): string {
  return STAFF_PERMISSIONS.find((p) => p.key === key)?.label ?? key;
}
