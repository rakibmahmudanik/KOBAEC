import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "./cn";

export const controlClass =
  "w-full rounded-control border border-input bg-card px-3 text-body text-foreground " +
  "transition-colors duration-[120ms] aria-invalid:border-destructive disabled:bg-muted";

type Meta = { label: string; hint?: string; error?: string };
type A11y = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

function Wrapper({ label, hint, error, required, id, children }: Meta & { required?: boolean; id?: string; children: (a: A11y) => ReactNode }) {
  const auto = useId();
  const controlId = id ?? auto;
  const noteId = `${controlId}-note`;
  const note = error ?? hint;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={controlId} className="text-small font-medium">
        {label}
        {!required && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      {children({ id: controlId, "aria-invalid": error ? true : undefined, "aria-describedby": note ? noteId : undefined })}
      {note && <p id={noteId} className={cn("text-small", error ? "text-danger-ink" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}

export function Field({ label, hint, error, id, className, ...props }: Meta & ComponentProps<"input">) {
  return (
    <Wrapper label={label} hint={hint} error={error} id={id} required={props.required}>
      {(a) => <input {...props} {...a} className={cn(controlClass, "h-11", className)} />}
    </Wrapper>
  );
}

export function SelectField({ label, hint, error, id, className, children, ...props }: Meta & ComponentProps<"select">) {
  return (
    <Wrapper label={label} hint={hint} error={error} id={id} required={props.required}>
      {(a) => <select {...props} {...a} className={cn(controlClass, "h-11", className)}>{children}</select>}
    </Wrapper>
  );
}

export function TextareaField({ label, hint, error, id, className, ...props }: Meta & ComponentProps<"textarea">) {
  return (
    <Wrapper label={label} hint={hint} error={error} id={id} required={props.required}>
      {(a) => <textarea rows={4} {...props} {...a} className={cn(controlClass, "py-2.5", className)} />}
    </Wrapper>
  );
}
