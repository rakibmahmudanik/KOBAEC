"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Archive, ArchiveRestore, GraduationCap } from "lucide-react";

import {
  saveProgram,
  toggleProgramActive,
  type UniversityActionState,
} from "@/actions/universities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { EmptyState } from "@/components/shared/empty-state";
import { SubmitButton } from "@/components/shared/confirmation-dialog";
import { LEVEL_LABEL } from "@/components/shared/university-card";

const initialState: UniversityActionState = { ok: false };

type Program = {
  id: string;
  name: string;
  level: string;
  durationMonths: number | null;
  tuitionPerYear: string | null;
  currency: string;
  language: string | null;
  requirements: string | null;
  isActive: boolean;
};

export function ProgramManager({
  universityId,
  programs,
}: {
  universityId: string;
  programs: Program[];
}) {
  const [saveState, saveAction] = useActionState(saveProgram, initialState);
  const [toggleState, toggleAction] = useActionState(toggleProgramActive, initialState);
  const [editing, setEditing] = useState<Program | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    for (const state of [saveState, toggleState]) {
      if (state.message) {
        if (state.ok) toast.success(state.message);
        else toast.error(state.message);
      }
    }
    if (saveState.ok) {
      setEditing(null);
      setAdding(false);
    }
  }, [saveState, toggleState]);

  const showForm = adding || editing !== null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="size-4 text-muted-foreground" aria-hidden="true" />
            Programmes ({programs.length})
          </CardTitle>
          {!showForm && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus className="size-3.5" />
              Add programme
            </Button>
          )}
        </CardHeader>

        <CardContent>
          {programs.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No programmes recorded"
              description="Add the programmes members can apply to, with their level, duration and requirements."
              compact
            />
          ) : (
            <ul className="divide-y divide-border">
              {programs.map((program) => (
                <li
                  key={program.id}
                  className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        {LEVEL_LABEL[program.level] ?? program.level}
                      </Badge>
                      <span className="font-medium">{program.name}</span>
                      {program.language && (
                        <Badge variant="outline">{program.language}</Badge>
                      )}
                      {!program.isActive && <Badge variant="neutral">Retired</Badge>}
                    </div>

                    <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                      {program.durationMonths && <span>{program.durationMonths} months</span>}
                      {program.tuitionPerYear && (
                        <span>
                          {program.tuitionPerYear} {program.currency} per year
                        </span>
                      )}
                    </p>

                    {program.requirements && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {program.requirements}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditing(program);
                        setAdding(false);
                      }}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>

                    <form action={toggleAction}>
                      <input type="hidden" name="programId" value={program.id} />
                      <SubmitButton variant="ghost" size="sm" pendingLabel="Working…">
                        {program.isActive ? (
                          <>
                            <Archive className="size-3.5" />
                            Retire
                          </>
                        ) : (
                          <>
                            <ArchiveRestore className="size-3.5" />
                            Restore
                          </>
                        )}
                      </SubmitButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
            Retiring a programme hides it from members but keeps it on record — student
            registrations may reference it.
          </p>
        </CardContent>
      </Card>

      {showForm && (
        <Card className="border-brand-200 dark:border-brand-800">
          <CardHeader>
            <CardTitle>{editing ? "Edit programme" : "Add a programme"}</CardTitle>
          </CardHeader>
          <CardContent>
            {saveState.message && !saveState.ok && (
              <Alert variant="destructive" className="mb-4">
                {saveState.message}
              </Alert>
            )}

            <form action={saveAction} className="space-y-4">
              <input type="hidden" name="universityId" value={universityId} />
              {editing && <input type="hidden" name="programId" value={editing.id} />}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Programme name"
                  htmlFor="programName"
                  required
                  error={saveState.errors?.name}
                >
                  <Input
                    id="programName"
                    name="name"
                    required
                    defaultValue={editing?.name}
                    placeholder="Korean Language Programme"
                  />
                </Field>

                <Field label="Level" htmlFor="level" required error={saveState.errors?.level}>
                  <Select
                    id="level"
                    name="level"
                    required
                    defaultValue={editing?.level ?? "KLP"}
                  >
                    <option value="KLP">Korean Language Programme (KLP)</option>
                    <option value="EAP">English-taught programme (EAP)</option>
                    <option value="BACHELOR">Bachelor</option>
                    <option value="MASTERS">Master&apos;s</option>
                    <option value="PHD">PhD</option>
                  </Select>
                </Field>

                <Field
                  label="Duration (months)"
                  htmlFor="durationMonths"
                  error={saveState.errors?.durationMonths}
                >
                  <Input
                    id="durationMonths"
                    name="durationMonths"
                    type="number"
                    min={1}
                    defaultValue={editing?.durationMonths ?? ""}
                  />
                </Field>

                <Field label="Language" htmlFor="language" error={saveState.errors?.language}>
                  <Input
                    id="language"
                    name="language"
                    defaultValue={editing?.language ?? ""}
                    placeholder="Korean / English"
                  />
                </Field>

                <Field
                  label="Tuition per year"
                  htmlFor="tuitionPerYear"
                  error={saveState.errors?.tuitionPerYear}
                >
                  <Input
                    id="tuitionPerYear"
                    name="tuitionPerYear"
                    type="number"
                    min={0}
                    step="1000"
                    defaultValue={editing?.tuitionPerYear ?? ""}
                  />
                </Field>

                <Field label="Currency" htmlFor="currency" error={saveState.errors?.currency}>
                  <Input
                    id="currency"
                    name="currency"
                    defaultValue={editing?.currency ?? "KRW"}
                  />
                </Field>
              </div>

              <Field
                label="Requirements"
                htmlFor="programRequirements"
                error={saveState.errors?.requirements}
                hint="Entry requirements specific to this programme."
              >
                <Textarea
                  id="programRequirements"
                  name="requirements"
                  rows={3}
                  defaultValue={editing?.requirements ?? ""}
                />
              </Field>

              <div className="flex gap-2">
                <SubmitButton pendingLabel="Saving…">
                  {editing ? "Save programme" : "Add programme"}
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
    </div>
  );
}
