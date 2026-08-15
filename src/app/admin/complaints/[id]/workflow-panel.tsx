"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Gavel, UserCog } from "lucide-react";

import {
  transitionComplaint,
  assignComplaint,
  type ComplaintActionState,
} from "@/actions/complaints";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { StatusBadge } from "@/components/shared/status-badge";
import { COMPLAINT_TRANSITIONS } from "@/lib/complaint-access";
import { humanizeEnum } from "@/lib/utils";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: ComplaintActionState = { ok: false };

/** States that require a written decision before they can be applied. */
const REQUIRES_DECISION = new Set(["RESOLVED", "DISMISSED"]);

export function ComplaintWorkflowPanel({
  complaintId,
  currentStatus,
  assignedToId,
  handlers,
}: {
  complaintId: string;
  currentStatus: string;
  assignedToId: string | null;
  handlers: { id: string; name: string; systemRole: string }[];
}) {
  const [transitionState, transitionAction] = useActionState(
    transitionComplaint,
    initialState,
  );
  const [assignState, assignAction] = useActionState(assignComplaint, initialState);

  const [nextStatus, setNextStatus] = useState("");

  useEffect(() => {
    for (const state of [transitionState, assignState]) {
      if (state.message) {
        if (state.ok) toast.success(state.message);
        else toast.error(state.message);
      }
    }
  }, [transitionState, assignState]);

  const allowed = COMPLAINT_TRANSITIONS[currentStatus] ?? [];
  const needsDecision = REQUIRES_DECISION.has(nextStatus);

  return (
    <div className="space-y-6">
      {/* ── Assignment ────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog className="size-4 text-muted-foreground" aria-hidden="true" />
            Handler
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form action={assignAction} className="space-y-3">
            <input type="hidden" name="complaintId" value={complaintId} />

            <Field label="Assigned to" htmlFor="assignedToId">
              <Select
                id="assignedToId"
                name="assignedToId"
                defaultValue={assignedToId ?? ""}
              >
                <option value="">Unassigned</option>
                {handlers.map((handler) => (
                  <option key={handler.id} value={handler.id}>
                    {handler.name} — {humanizeEnum(handler.systemRole)}
                  </option>
                ))}
              </Select>
            </Field>

            <p className="text-xs text-muted-foreground">
              Assignment grants access to this complaint, including its evidence.
            </p>

            <SubmitButton variant="outline" size="sm" pendingLabel="Saving…">
              Update handler
            </SubmitButton>
          </form>
        </CardContent>
      </Card>

      {/* ── Workflow ──────────────────────────────────────────────────── */}
      <Card className="border-brand-200 dark:border-brand-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gavel className="size-4 text-muted-foreground" aria-hidden="true" />
            Advance the case
          </CardTitle>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            Currently <StatusBadge status={currentStatus} />
          </p>
        </CardHeader>

        <CardContent>
          {allowed.length === 0 ? (
            <Alert variant="default">
              This complaint is closed. No further status changes are possible; the record
              is retained permanently.
            </Alert>
          ) : (
            <form action={transitionAction} className="space-y-4">
              <input type="hidden" name="complaintId" value={complaintId} />

              {transitionState.message && !transitionState.ok && (
                <Alert variant="destructive">{transitionState.message}</Alert>
              )}

              <Field
                label="Move to"
                htmlFor="toStatus"
                required
                error={transitionState.errors?.toStatus}
                hint="Only transitions permitted by the Complaint Policy are offered."
              >
                <Select
                  id="toStatus"
                  name="toStatus"
                  required
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                >
                  <option value="" disabled>
                    Choose the next step…
                  </option>
                  {allowed.map((status) => (
                    <option key={status} value={status}>
                      {humanizeEnum(status)}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Note for the record"
                htmlFor="note"
                required
                error={transitionState.errors?.note}
                hint="Visible to both parties. Explains why the case moved."
              >
                <Textarea id="note" name="note" rows={3} required />
              </Field>

              {needsDecision && (
                <Field
                  label="Written decision"
                  htmlFor="resolution"
                  required
                  error={transitionState.errors?.resolution}
                  hint="The reasoned outcome. This is the association's formal decision and is retained permanently."
                >
                  <Textarea id="resolution" name="resolution" rows={6} required />
                </Field>
              )}

              {nextStatus === "RESOLVED" && (
                <Alert variant="warning" title="Resolving does not issue a sanction">
                  If the complaint is upheld and disciplinary action is warranted, issue it
                  separately from the disciplinary module. Disciplinary records survive the
                  closure of the complaint that produced them.
                </Alert>
              )}

              {nextStatus === "DISMISSED" && (
                <Alert variant="info">
                  Dismissal is recorded with your reasons and is visible to both parties.
                </Alert>
              )}

              <SubmitButton disabled={!nextStatus} pendingLabel="Recording…">
                Record and notify
              </SubmitButton>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
