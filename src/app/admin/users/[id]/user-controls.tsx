"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { UserCog, Ban, RotateCcw, Mail, ShieldOff } from "lucide-react";

import {
  changeUserRole,
  changeUserStatus,
  sendPasswordSetupLink,
  type UserActionState,
} from "@/actions/admin-users";
import { resetUserTwoFactor, type TwoFactorState } from "@/actions/two-factor";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";
import { humanizeEnum } from "@/lib/utils";

const initialState: UserActionState = { ok: false };
const initial2FA: TwoFactorState = { ok: false };

export function UserControls({
  userId,
  userName,
  currentRole,
  currentStatus,
  isSelf,
  canAssignRoles,
  canManageUsers,
  actorIsSuperAdmin,
  twoFactorEnabled,
  hasAgency,
}: {
  userId: string;
  userName: string;
  currentRole: string;
  currentStatus: string;
  isSelf: boolean;
  canAssignRoles: boolean;
  canManageUsers: boolean;
  actorIsSuperAdmin: boolean;
  twoFactorEnabled: boolean;
  hasAgency: boolean;
}) {
  const [roleState, roleAction] = useActionState(changeUserRole, initialState);
  const [statusState, statusAction] = useActionState(changeUserStatus, initialState);
  const [linkState, linkAction] = useActionState(sendPasswordSetupLink, initialState);
  const [resetState, resetAction] = useActionState(resetUserTwoFactor, initial2FA);
  const [role, setRole] = useState(currentRole);

  useEffect(() => {
    for (const state of [roleState, statusState, linkState, resetState]) {
      if (state.message) {
        if (state.ok) toast.success(state.message);
        else toast.error(state.message);
      }
    }
  }, [roleState, statusState, linkState, resetState]);

  // Staff and agency roles are separate worlds; the server rejects a move
  // between them without unlinking, so the UI does not offer it.
  const roleOptions = hasAgency
    ? ["AGENCY_OWNER", "AGENCY_STAFF"]
    : ["ADMIN", "EXECUTIVE", ...(actorIsSuperAdmin ? ["SUPER_ADMIN"] : [])];

  return (
    <div className="space-y-6">
      {canAssignRoles && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCog className="size-4 text-muted-foreground" aria-hidden="true" />
              Role
            </CardTitle>
          </CardHeader>
          <CardContent>
            {roleState.message && !roleState.ok && (
              <Alert variant="destructive" className="mb-4">
                {roleState.message}
              </Alert>
            )}

            <form action={roleAction} className="space-y-3">
              <input type="hidden" name="userId" value={userId} />

              <Field label="System role" htmlFor="systemRole" required>
                <Select
                  id="systemRole"
                  name="systemRole"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {humanizeEnum(r)}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Reason"
                htmlFor="reason"
                required
                error={roleState.errors?.reason}
                hint="Recorded permanently in the audit log."
              >
                <Textarea id="reason" name="reason" rows={2} required />
              </Field>

              {role === "SUPER_ADMIN" && (
                <Alert variant="warning" title="Super admin holds every permission">
                  It cannot be restricted and can grant the same role to others. Give it
                  only to people who should be able to do anything on the platform.
                </Alert>
              )}

              <SubmitButton disabled={role === currentRole} pendingLabel="Changing…">
                Change role
              </SubmitButton>
            </form>
          </CardContent>
        </Card>
      )}

      {canManageUsers && (
        <Card>
          <CardHeader>
            <CardTitle>Account actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isSelf && (
              <Alert variant="info">
                This is your own account — status changes are blocked to stop you locking
                yourself out.
              </Alert>
            )}

            <form action={linkAction}>
              <input type="hidden" name="userId" value={userId} />
              <SubmitButton variant="outline" size="sm" pendingLabel="Sending…">
                <Mail className="size-3.5" />
                Send password reset link
              </SubmitButton>
            </form>

            {twoFactorEnabled && actorIsSuperAdmin && (
              <ConfirmationDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <ShieldOff className="size-3.5" />
                    Reset two-factor
                  </Button>
                }
                title={`Reset 2FA for ${userName}`}
                warning="Use this only when someone has genuinely lost their device. It removes their second factor entirely until they enrol again — verify who you are talking to first."
                confirmLabel="Reset two-factor"
                destructive
                requireReason
                reasonLabel="Reason"
                action={resetAction}
                hiddenFields={{ userId }}
              />
            )}

            {!isSelf && currentStatus === "ACTIVE" && (
              <ConfirmationDialog
                trigger={
                  <Button variant="destructive" size="sm">
                    <Ban className="size-3.5" />
                    Suspend account
                  </Button>
                }
                title={`Suspend ${userName}`}
                warning="They cannot sign in until reinstated. Existing sessions are invalidated on their next request."
                confirmLabel="Suspend"
                destructive
                requireReason
                reasonLabel="Reason"
                action={statusAction}
                hiddenFields={{ userId, status: "SUSPENDED" }}
              />
            )}

            {!isSelf && currentStatus !== "ACTIVE" && (
              <ConfirmationDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <RotateCcw className="size-3.5" />
                    Reactivate account
                  </Button>
                }
                title={`Reactivate ${userName}`}
                warning="They regain access immediately with their existing password and role."
                confirmLabel="Reactivate"
                requireReason
                reasonLabel="Reason"
                action={statusAction}
                hiddenFields={{ userId, status: "ACTIVE" }}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
