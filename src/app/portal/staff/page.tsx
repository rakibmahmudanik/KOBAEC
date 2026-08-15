import type { Metadata } from "next";

import { requireAuth } from "@/lib/session";
import { listAgencyStaff } from "@/actions/staff";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/misc";
import { StaffManager } from "@/components/shared/staff-manager";

export const metadata: Metadata = { title: "Staff accounts" };
export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const user = await requireAuth();

  // The layout renders its own message for an unlinked account, but pages and
  // layouts render concurrently — without this the query below would run with
  // a null agencyId and throw before the layout's guard is ever seen.
  if (!user.agencyId) return null;
  const agencyId = user.agencyId;

  const staff = await listAgencyStaff(agencyId);

  return (
    <>
      <PageHeader
        title="Staff accounts"
        description="Accounts your agency has created for its employees, and what each may access."
        breadcrumbs={[{ label: "Portal", href: "/portal" }, { label: "Staff" }]}
      />

      <Alert variant="info" className="mb-6" title="Owner responsibilities">
        Staff accounts act on behalf of your agency. Your agency remains responsible for
        their conduct under the Code of Conduct. Staff can never accept policies on the
        agency&apos;s behalf, change the agency profile, or alter association settings —
        those actions are restricted to the owner account.
      </Alert>

      <StaffManager
        agencyId={agencyId}
        staff={staff}
        canManage={user.permissions.has("agency.staff.manage")}
      />
    </>
  );
}
