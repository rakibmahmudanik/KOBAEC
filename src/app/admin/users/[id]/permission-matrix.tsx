"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, X, RotateCcw } from "lucide-react";

import { setUserPermission, type UserActionState } from "@/actions/admin-users";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { cn, humanizeEnum } from "@/lib/utils";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: UserActionState = { ok: false };

export type PermissionRow = {
  key: string;
  module: string;
  label: string;
  fromBaseline: boolean;
  fromPosition?: boolean;
  fromUser?: boolean;
  effective: boolean;
};

/**
 * Shows the effective permission and, crucially, *where it came from* —
 * role baseline, committee seat, or an individual override. Without that,
 * "why can this person do X" is unanswerable.
 */
export function PermissionMatrix({
  userId,
  rows,
  canEdit,
}: {
  userId: string;
  rows: PermissionRow[];
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState(setUserPermission, initialState);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (state.message) {
      if (state.ok) toast.success(state.message);
      else toast.error(state.message);
    }
  }, [state]);

  const visible = filter
    ? rows.filter(
        (r) =>
          r.label.toLowerCase().includes(filter.toLowerCase()) ||
          r.key.toLowerCase().includes(filter.toLowerCase()),
      )
    : rows;

  const grouped = visible.reduce<Record<string, PermissionRow[]>>((acc, row) => {
    (acc[row.module] ??= []).push(row);
    return acc;
  }, {});

  const overrides = rows.filter((r) => r.fromUser !== undefined).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Effective permissions</CardTitle>
          <p className="text-sm text-muted-foreground">
            {rows.filter((r) => r.effective).length} of {rows.length} granted
            {overrides > 0 && ` · ${overrides} individual override${overrides === 1 ? "" : "s"}`}
          </p>
        </CardHeader>
        <CardContent>
          <Alert variant="info" className="mb-4">
            Resolution order: role baseline → committee seat grants → individual
            overrides. An explicit <strong>deny</strong> always beats an allow, whichever
            level it came from.
          </Alert>

          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter permissions…"
            aria-label="Filter permissions"
            className="mb-4 flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm sm:max-w-sm"
          />

          <div className="space-y-6">
            {Object.entries(grouped).map(([module, moduleRows]) => (
              <section key={module}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {humanizeEnum(module)}
                </h3>

                <ul className="divide-y divide-border rounded-lg border border-border">
                  {moduleRows.map((row) => (
                    <li
                      key={row.key}
                      className="flex flex-wrap items-center gap-3 px-3 py-2.5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm">{row.label}</span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {row.key}
                        </span>
                      </span>

                      <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <Source row={row} />
                        <Badge variant={row.effective ? "success" : "neutral"}>
                          {row.effective ? "Granted" : "Denied"}
                        </Badge>
                      </span>

                      {canEdit && (
                        <span className="flex shrink-0 gap-1">
                          <PermButton
                            action={formAction}
                            userId={userId}
                            permissionKey={row.key}
                            mode="allow"
                            active={row.fromUser === true}
                            label="Allow"
                            icon={Check}
                          />
                          <PermButton
                            action={formAction}
                            userId={userId}
                            permissionKey={row.key}
                            mode="deny"
                            active={row.fromUser === false}
                            label="Deny"
                            icon={X}
                          />
                          {row.fromUser !== undefined && (
                            <PermButton
                              action={formAction}
                              userId={userId}
                              permissionKey={row.key}
                              mode="clear"
                              active={false}
                              label="Reset"
                              icon={RotateCcw}
                            />
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Source({ row }: { row: PermissionRow }) {
  if (row.fromUser !== undefined) {
    return (
      <Badge variant={row.fromUser ? "info" : "danger"}>
        Individual {row.fromUser ? "allow" : "deny"}
      </Badge>
    );
  }
  if (row.fromPosition !== undefined) {
    return (
      <Badge variant="secondary">Seat {row.fromPosition ? "allow" : "deny"}</Badge>
    );
  }
  if (row.fromBaseline) return <Badge variant="outline">Role baseline</Badge>;
  return null;
}

function PermButton({
  action,
  userId,
  permissionKey,
  mode,
  active,
  label,
  icon: Icon,
}: {
  action: (formData: FormData) => void;
  userId: string;
  permissionKey: string;
  mode: string;
  active: boolean;
  label: string;
  icon: React.ElementType;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="permissionKey" value={permissionKey} />
      <input type="hidden" name="mode" value={mode} />
      <SubmitButton
        variant={active ? "default" : "ghost"}
        size="sm"
        className={cn("h-auto px-2 py-1 text-xs")}
      >
        <Icon className="size-3" />
        <span className="sr-only sm:not-sr-only">{label}</span>
      </SubmitButton>
    </form>
  );
}
