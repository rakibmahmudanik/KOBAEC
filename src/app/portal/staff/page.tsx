import type { Metadata } from "next";

import { requireAuth } from "@/lib/session";
import { listAgencyStaff } from "@/actions/staff";
import { Notice, PageHeader } from "@/components/kit";
import { StaffManager } from "@/components/shared/staff-manager";

export const metadata: Metadata = { title: "Staff accounts" };
export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const user = await requireAuth();

  // Guard against concurrent layout/page render when agencyId is absent.
  if (!user.agencyId) return null;
  const agencyId = user.agencyId;

  const canManage = user.permissions.has("agency.staff.manage");
  const staff = await listAgencyStaff(agencyId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff accounts"
        description="Accounts created by your agency owner and the portal permissions granted to each employee."
      />

      <Notice tone="info" title="Why some actions are restricted to the agency owner">
        Staff accounts act on behalf of your agency, and the agency remains accountable for
        their conduct. To protect legal accountability, only the agency owner account can
        accept KOBAEC policies, edit legal agency profile fields, cast association ballots,
        submit membership renewals, or manage staff accounts and permissions.
      </Notice>

      {!canManage && (
        <Notice tone="warning" title="Staff management unavailable on this account">
          You are signed in with a staff role. Adding or modifying staff accounts is
          unavailable because owner-only authority is required to delegate agency permissions.
        </Notice>
      )}

      <StaffManager agencyId={agencyId} staff={staff} canManage={canManage} />
    </div>
  );
}
