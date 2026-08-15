"use client";

import { useActionState } from "react";

import { updateSettings, type SettingsActionState } from "@/actions/settings";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox, Alert } from "@/components/ui/misc";
import { SubmitButton } from "@/components/shared/confirmation-dialog";

const initialState: SettingsActionState = { ok: false };

export type SettingField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "boolean";
  value: unknown;
};

export function SettingsForm({
  fields,
  disabled,
}: {
  fields: SettingField[];
  disabled: boolean;
}) {
  const [state, formAction] = useActionState(updateSettings, initialState);

  // The server needs to know how to coerce each submitted value.
  const types = Object.fromEntries(fields.map((f) => [f.key, f.type]));

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="__types" value={JSON.stringify(types)} />

      {state.message && (
        <Alert variant={state.ok ? "success" : "destructive"}>{state.message}</Alert>
      )}

      <div className="space-y-4">
        {fields.map((field) => {
          if (field.type === "boolean") {
            return (
              <label
                key={field.key}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3"
              >
                <Checkbox
                  name={field.key}
                  defaultChecked={Boolean(field.value)}
                  disabled={disabled}
                  className="mt-0.5"
                />
                <span className="text-sm">
                  <span className="font-medium">{field.label}</span>
                  <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                    {field.key}
                  </span>
                </span>
              </label>
            );
          }

          return (
            <Field
              key={field.key}
              label={field.label}
              htmlFor={field.key}
              hint={field.key}
            >
              {field.type === "textarea" ? (
                <Textarea
                  id={field.key}
                  name={field.key}
                  defaultValue={String(field.value ?? "")}
                  rows={2}
                  disabled={disabled}
                />
              ) : (
                <Input
                  id={field.key}
                  name={field.key}
                  type={field.type === "number" ? "number" : "text"}
                  defaultValue={String(field.value ?? "")}
                  disabled={disabled}
                />
              )}
            </Field>
          );
        })}
      </div>

      {!disabled && <SubmitButton pendingLabel="Saving…">Save settings</SubmitButton>}
    </form>
  );
}
