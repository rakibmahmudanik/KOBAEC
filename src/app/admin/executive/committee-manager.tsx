"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, UserMinus, UserCog } from "lucide-react";

import {
  saveExecutivePosition,
  endExecutiveTerm,
  type ExecutiveActionState,
} from "@/actions/executive";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { ConfirmationDialog, SubmitButton } from "@/components/shared/confirmation-dialog";
import { humanizeEnum } from "@/lib/utils";

const initialState: ExecutiveActionState = { ok: false };

const POSITIONS = [
  "PRESIDENT",
  "VICE_PRESIDENT",
  "GENERAL_SECRETARY",
  "JOINT_SECRETARY",
  "TREASURER",
  "EXECUTIVE_MEMBER",
] as const;

export type Seat = {
  id: string;
  position: string;
  title: string | null;
  userId: string;
  userName: string;
  termStart: string;
  termEnd: string | null;
  displayOrder: number;
  bio: string | null;
  publicEmail: string | null;
  publicPhone: string | null;
};

export function CommitteeManager({
  seats,
  officers,
  canManagePermissions,
}: {
  seats: Seat[];
  officers: { id: string; name: string; email: string; systemRole: string }[];
  canManagePermissions: boolean;
}) {
  const [saveState, saveAction] = useActionState(saveExecutivePosition, initialState);
  const [endState, endAction] = useActionState(endExecutiveTerm, initialState);
  const [editing, setEditing] = useState<Seat | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    for (const state of [saveState, endState]) {
      if (state.message) {
        if (state.ok) toast.success(state.message);
        else toast.error(state.message);
      }
    }
    if (saveState.ok) {
      setEditing(null);
      setAdding(false);
    }
  }, [saveState, endState]);

  const showForm = adding || editing !== null;
  const err = saveState.errors ?? {};

  return (
    <div className="space-y-6">
      {!showForm && (
        <div className="flex justify-end">
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            Appoint a committee member
          </Button>
        </div>
      )}

      {showForm && (
        <Card className="border-brand-200 dark:border-brand-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCog className="size-4 text-muted-foreground" aria-hidden="true" />
              {editing ? `Edit ${humanizeEnum(editing.position)} seat` : "Appoint a committee member"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {saveState.message && !saveState.ok && (
              <Alert variant="destructive" className="mb-4">
                {saveState.message}
              </Alert>
            )}

            <form action={saveAction} className="space-y-4" noValidate>
              {editing && <input type="hidden" name="positionId" value={editing.id} />}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Person"
                  htmlFor="userId"
                  required
                  error={err.userId}
                  hint="KOBAEC officers only — agency accounts cannot hold a seat."
                >
                  <Select
                    id="userId"
                    name="userId"
                    required
                    defaultValue={editing?.userId ?? ""}
                  >
                    <option value="" disabled>
                      Choose an officer…
                    </option>
                    {officers.map((officer) => (
                      <option key={officer.id} value={officer.id}>
                        {officer.name} — {officer.email}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Position" htmlFor="position" required error={err.position}>
                  <Select
                    id="position"
                    name="position"
                    required
                    defaultValue={editing?.position ?? "EXECUTIVE_MEMBER"}
                  >
                    {POSITIONS.map((p) => (
                      <option key={p} value={p}>
                        {humanizeEnum(p)}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label="Custom title"
                  htmlFor="title"
                  error={err.title}
                  hint="Optional — overrides the position name on the public page."
                >
                  <Input id="title" name="title" defaultValue={editing?.title ?? ""} />
                </Field>

                <Field
                  label="Display order"
                  htmlFor="displayOrder"
                  error={err.displayOrder}
                  hint="Lower numbers appear first."
                >
                  <Input
                    id="displayOrder"
                    name="displayOrder"
                    type="number"
                    min={0}
                    defaultValue={editing?.displayOrder ?? 0}
                  />
                </Field>

                <Field label="Term start" htmlFor="termStart" required error={err.termStart}>
                  <Input
                    id="termStart"
                    name="termStart"
                    type="date"
                    required
                    defaultValue={editing?.termStart ?? ""}
                  />
                </Field>

                <Field
                  label="Term end"
                  htmlFor="termEnd"
                  error={err.termEnd}
                  hint="Leave blank for a current, open-ended term."
                >
                  <Input
                    id="termEnd"
                    name="termEnd"
                    type="date"
                    defaultValue={editing?.termEnd ?? ""}
                  />
                </Field>

                <Field label="Public email" htmlFor="publicEmail" error={err.publicEmail}>
                  <Input
                    id="publicEmail"
                    name="publicEmail"
                    type="email"
                    defaultValue={editing?.publicEmail ?? ""}
                  />
                </Field>

                <Field label="Public phone" htmlFor="publicPhone" error={err.publicPhone}>
                  <Input
                    id="publicPhone"
                    name="publicPhone"
                    defaultValue={editing?.publicPhone ?? ""}
                  />
                </Field>
              </div>

              <Field
                label="Biography"
                htmlFor="bio"
                error={err.bio}
                hint="Shown on the public executive committee page."
              >
                <Textarea id="bio" name="bio" rows={3} defaultValue={editing?.bio ?? ""} />
              </Field>

              {!editing && (
                <Alert variant="info">
                  Appointing someone also grants their account the EXECUTIVE role, so they
                  can reach the papers the committee decides on.
                </Alert>
              )}

              <div className="flex gap-2">
                <SubmitButton pendingLabel="Saving…">
                  {editing ? "Save seat" : "Appoint"}
                </SubmitButton>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditing(null);
                    setAdding(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Per-seat controls appended to the cards rendered by the page. */}
      <div className="grid gap-3 sm:grid-cols-2">
        {seats.map((seat) => (
          <Card key={seat.id}>
            <CardContent className="flex flex-wrap items-center gap-2 p-4">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {seat.title ?? humanizeEnum(seat.position)}
                </span>
                <span className="text-xs text-muted-foreground">{seat.userName}</span>
              </span>

              <Button variant="outline" size="sm" onClick={() => { setEditing(seat); setAdding(false); }}>
                <Pencil className="size-3.5" />
                Edit
              </Button>

              <ConfirmationDialog
                trigger={
                  <Button variant="destructive" size="sm">
                    <UserMinus className="size-3.5" />
                    End term
                  </Button>
                }
                title={`End ${seat.userName}'s term`}
                description={seat.title ?? humanizeEnum(seat.position)}
                warning="The seat is kept as history — who held office when is part of the association's record. If this is their only seat, the account drops from EXECUTIVE to ADMIN."
                confirmLabel="End term"
                destructive
                requireReason
                reasonLabel="Reason"
                action={endAction}
                hiddenFields={{ positionId: seat.id }}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      {canManagePermissions && seats.length > 0 && (
        <Alert variant="info">
          Permissions attached to a seat follow the seat, not the person — a new treasurer
          inherits the treasurer&apos;s permissions automatically. Set them from the
          Permissions tab on each committee member.
        </Alert>
      )}
    </div>
  );
}
