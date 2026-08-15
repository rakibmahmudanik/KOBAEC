"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { UserPlus, Pencil, Ban, RotateCcw } from "lucide-react";

import {
  inviteStaffMember,
  updateStaffMember,
  setStaffActive,
  type StaffActionState,
} from "@/actions/staff";
import { STAFF_PERMISSIONS, STAFF_ROLES } from "@/lib/staff-permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";
import { formatDate, humanizeEnum } from "@/lib/utils";

const initialState: StaffActionState = { ok: false };

export type StaffRow = {
  id: string;
  role: string;
  jobTitle: string | null;
  permissions: string[];
  isActive: boolean;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    lastLoginAt: Date | null;
  };
};

/**
 * Staff roster with inline editing.
 *
 * Used by both the agency owner's portal and the secretariat's member detail
 * page — the server action authorises each caller, so the same component is
 * safe in both places and the two views cannot drift apart.
 */
export function StaffManager({
  agencyId,
  staff,
  canManage,
}: {
  agencyId: string;
  staff: StaffRow[];
  canManage: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button
            variant={adding ? "ghost" : "default"}
            size="sm"
            onClick={() => {
              setAdding((v) => !v);
              setEditingId(null);
            }}
          >
            <UserPlus className="size-4" />
            {adding ? "Cancel" : "Add staff account"}
          </Button>
        </div>
      )}

      {adding && (
        <InviteForm
          agencyId={agencyId}
          onDone={() => setAdding(false)}
        />
      )}

      {staff.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No staff accounts yet"
          description={
            canManage
              ? "Add an account for each employee who needs portal access. They set their own password from the emailed link."
              : "The agency owner creates and manages staff accounts from their portal."
          }
          compact
        />
      ) : (
        <div className="space-y-3">
          {staff.map((member) =>
            editingId === member.id ? (
              <EditForm
                key={member.id}
                member={member}
                onDone={() => setEditingId(null)}
              />
            ) : (
              <StaffCard
                key={member.id}
                member={member}
                canManage={canManage}
                onEdit={() => {
                  setEditingId(member.id);
                  setAdding(false);
                }}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
}

function StaffCard({
  member,
  canManage,
  onEdit,
}: {
  member: StaffRow;
  canManage: boolean;
  onEdit: () => void;
}) {
  const [state, formAction] = useActionState(setStaffActive, initialState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {member.user.name}
              {member.jobTitle && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {member.jobTitle}
                </span>
              )}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {member.user.email}
              {member.user.phone && ` · ${member.user.phone}`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Added {formatDate(member.createdAt)} · last sign-in{" "}
              {member.user.lastLoginAt ? formatDate(member.user.lastLoginAt) : "never"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{humanizeEnum(member.role)}</Badge>
            <StatusBadge status={member.user.status} />
          </div>
        </div>

        {member.permissions.length > 0 && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Granted access
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {member.permissions.map((permission) => (
                <li key={permission}>
                  <Badge variant="outline">
                    {STAFF_PERMISSIONS.find((p) => p.key === permission)?.label ??
                      permission}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}

        {canManage && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
            <Button variant="outline" size="sm" onClick={onEdit}>
              <Pencil className="size-3.5" />
              Edit role and access
            </Button>

            {member.isActive ? (
              <ConfirmationDialog
                trigger={
                  <Button variant="destructive" size="sm">
                    <Ban className="size-3.5" />
                    Deactivate
                  </Button>
                }
                title={`Deactivate ${member.user.name}`}
                warning="They lose portal access immediately. The account and its history are kept so the audit trail still resolves — reactivate to restore access with the same password."
                confirmLabel="Deactivate"
                destructive
                requireReason
                reasonLabel="Reason"
                action={formAction}
                hiddenFields={{ staffId: member.id, activate: "false" }}
              />
            ) : (
              <ConfirmationDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <RotateCcw className="size-3.5" />
                    Reactivate
                  </Button>
                }
                title={`Reactivate ${member.user.name}`}
                warning="They regain portal access immediately with their existing password and granted permissions."
                confirmLabel="Reactivate"
                action={formAction}
                hiddenFields={{ staffId: member.id, activate: "true" }}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function InviteForm({ agencyId, onDone }: { agencyId: string; onDone: () => void }) {
  const [state, formAction] = useActionState(inviteStaffMember, initialState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      onDone();
    } else {
      toast.error(state.message);
    }
  }, [state, onDone]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>New staff account</CardTitle>
      </CardHeader>
      <CardContent>
        <Alert variant="info" className="mb-4">
          No password is set here. They receive an email with a link to choose their own,
          valid for 7 days. Resend it any time from Users &amp; roles.
        </Alert>

        {state.message && !state.ok && (
          <Alert variant="destructive" className="mb-4">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="agencyId" value={agencyId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="name" required error={state.errors?.name}>
              <Input id="name" name="name" required autoComplete="off" />
            </Field>
            <Field label="Email" htmlFor="email" required error={state.errors?.email}>
              <Input id="email" name="email" type="email" required autoComplete="off" />
            </Field>
            <Field label="Mobile" htmlFor="phone" error={state.errors?.phone}>
              <Input id="phone" name="phone" placeholder="01XXXXXXXXX" />
            </Field>
            <Field label="Role" htmlFor="role" required error={state.errors?.role}>
              <Select id="role" name="role" defaultValue="CONSULTANT">
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {humanizeEnum(r)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Job title" htmlFor="jobTitle" error={state.errors?.jobTitle}>
              <Input id="jobTitle" name="jobTitle" placeholder="Optional" />
            </Field>
          </div>

          <PermissionChecklist selected={["view_policies", "view_announcements"]} />

          <div className="flex gap-2">
            <SubmitButton pendingLabel="Adding…">Add staff account</SubmitButton>
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EditForm({ member, onDone }: { member: StaffRow; onDone: () => void }) {
  const [state, formAction] = useActionState(updateStaffMember, initialState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      onDone();
    } else {
      toast.error(state.message);
    }
  }, [state, onDone]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{member.user.name}</CardTitle>
        <p className="text-sm text-muted-foreground">{member.user.email}</p>
      </CardHeader>
      <CardContent>
        {state.message && !state.ok && (
          <Alert variant="destructive" className="mb-4">
            {state.message}
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="staffId" value={member.id} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" htmlFor={`role-${member.id}`} required>
              <Select id={`role-${member.id}`} name="role" defaultValue={member.role}>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {humanizeEnum(r)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Job title" htmlFor={`jobTitle-${member.id}`}>
              <Input
                id={`jobTitle-${member.id}`}
                name="jobTitle"
                defaultValue={member.jobTitle ?? ""}
              />
            </Field>
          </div>

          <PermissionChecklist selected={member.permissions} idPrefix={member.id} />

          <div className="flex gap-2">
            <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function PermissionChecklist({
  selected,
  idPrefix = "new",
}: {
  selected: readonly string[];
  idPrefix?: string;
}) {
  return (
    <fieldset className="rounded-lg border border-border p-4">
      <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Access
      </legend>
      <p className="mb-3 text-xs text-muted-foreground">
        Staff can never accept policies, edit the agency profile, file complaints, vote or
        submit a renewal — those bind the agency and stay with the owner.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {STAFF_PERMISSIONS.map((permission) => (
          <label
            key={permission.key}
            htmlFor={`${idPrefix}-${permission.key}`}
            className="flex items-center gap-2.5 text-sm"
          >
            <input
              id={`${idPrefix}-${permission.key}`}
              type="checkbox"
              name="permissions"
              value={permission.key}
              defaultChecked={selected.includes(permission.key)}
              className="size-4 rounded border-input"
            />
            {permission.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
