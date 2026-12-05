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
  photoUrl: string | null;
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
  // An empty committee has nothing to look at, so open straight on the form
  // rather than making the first appointment start with a hunt for a button.
  const [adding, setAdding] = useState(seats.length === 0);
  // Default to "new" when creating an appointment if all eligible officers
  // already occupy seats or none exist, so admins can add new people in one step.
  const activeUserIds = new Set(seats.map((s) => s.userId));
  const hasAvailableOfficer = officers.some((o) => !activeUserIds.has(o.id));
  const defaultPersonMode =
    seats.length === 0 || officers.length === 0 || !hasAvailableOfficer
      ? "new"
      : "existing";
  const [personMode, setPersonMode] = useState(defaultPersonMode);
  const [todayIso, setTodayIso] = useState("");

  useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (saveState.message) {
      if (saveState.ok) toast.success(saveState.message);
      else toast.error(saveState.message);
    }
    if (saveState.ok) {
      setEditing(null);
      setAdding(false);
    }
  }, [saveState]);

  useEffect(() => {
    if (endState.message) {
      if (endState.ok) toast.success(endState.message);
      else toast.error(endState.message);
    }
  }, [endState]);

  const showForm = adding || editing !== null;
  const err = saveState.errors ?? {};

  return (
    <div className="space-y-6">
      {!showForm && (
        <div className="flex justify-end">
          <Button
            onClick={() => {
              setEditing(null);
              setPersonMode(defaultPersonMode);
              setAdding(true);
            }}
          >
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

            <form
              key={editing ? `edit-${editing.id}` : "new-seat"}
              action={saveAction}
              className="space-y-4"
              noValidate
            >
              {editing && <input type="hidden" name="positionId" value={editing.id} />}

              {!editing && (
                <fieldset className="rounded-lg border border-border p-4">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Who holds this seat
                  </legend>

                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="personMode"
                        value="existing"
                        checked={personMode === "existing"}
                        onChange={() => setPersonMode("existing")}
                        disabled={officers.length === 0}
                        className="size-4"
                      />
                      An existing account
                      {officers.length === 0 && (
                        <span className="text-xs text-muted-foreground">(none yet)</span>
                      )}
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="personMode"
                        value="new"
                        checked={personMode === "new"}
                        onChange={() => setPersonMode("new")}
                        className="size-4"
                      />
                      A new person
                    </label>
                  </div>

                  {personMode === "existing" ? (
                    <Field
                      label="Person"
                      htmlFor="userId"
                      required
                      error={err.userId}
                      className="mt-4"
                      hint="KOBAEC officers only — agency accounts cannot hold a seat."
                    >
                      <Select id="userId" name="userId" defaultValue="">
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
                  ) : (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <Field
                        label="Full name"
                        htmlFor="newName"
                        required
                        error={err.newName}
                      >
                        <Input id="newName" name="newName" autoComplete="off" />
                      </Field>
                      <Field
                        label="Email"
                        htmlFor="newEmail"
                        required
                        error={err.newEmail}
                        hint="Their sign-in address. They set their own password from an emailed link."
                      >
                        <Input
                          id="newEmail"
                          name="newEmail"
                          type="email"
                          autoComplete="off"
                        />
                      </Field>
                      <Field label="Mobile" htmlFor="newPhone" error={err.newPhone}>
                        <Input id="newPhone" name="newPhone" placeholder="Optional" />
                      </Field>
                    </div>
                  )}
                </fieldset>
              )}

              {editing && <input type="hidden" name="userId" value={editing.userId} />}

              <div className="grid gap-4 sm:grid-cols-2">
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
                    defaultValue={editing?.termStart ?? todayIso}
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
                <Field
                  label="Upload portrait photo"
                  htmlFor="photoFile"
                  error={err.photoFile}
                  hint="Optional — JPG, PNG, or WebP portrait up to 2 MB."
                >
                  <Input
                    id="photoFile"
                    name="photoFile"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                  />
                </Field>

                <Field
                  label="Or portrait image path / URL"
                  htmlFor="photoUrl"
                  error={err.photoUrl}
                  hint="Optional — e.g. /committee/member.webp or https://..."
                >
                  <Input
                    id="photoUrl"
                    name="photoUrl"
                    placeholder="/committee/member.webp"
                    defaultValue={editing?.photoUrl ?? ""}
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
                  Appointing someone grants their account the EXECUTIVE role, so they can
                  reach the papers the committee decides on.
                  {personMode === "new" &&
                    " No password is set here — they receive a link to choose their own, valid for 7 days."}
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
