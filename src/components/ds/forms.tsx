import { useId, type ComponentProps, type ReactNode } from "react";
import { toneClass, type Tone } from "./badge";
import { Card } from "./cards";
import { cn } from "./cn";

export const controlClass =
  "w-full rounded-ds-control border border-ds-line-strong bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground " +
  "transition-[border-color,box-shadow] duration-150 hover:border-foreground/60 focus-visible:border-ring " +
  "aria-invalid:border-destructive disabled:bg-muted";

export function FormSection({ step, title, description, children }: { step?: number; title: string; description?: string; children: ReactNode }) {
  const id = useId();
  return (
    <Card>
      <section aria-labelledby={id}>
        <div className="mb-6 border-b border-border pb-4">
          <h2 id={id} className="text-lg font-semibold">{step !== undefined && <span className="mr-2 text-muted-foreground">{step}.</span>}{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
      </section>
    </Card>
  );
}

type Meta = { label: string; hint?: string; error?: string; wide?: boolean };
type A11y = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

function Wrap({ label, hint, error, wide, required, id, children }: Meta & { required?: boolean; id?: string; children: (a: A11y) => ReactNode }) {
  const auto = useId();
  const cid = id ?? auto;
  const note = error ?? hint;
  return (
    <div className={cn("flex flex-col gap-1.5", wide && "sm:col-span-2")}>
      <label htmlFor={cid} className="text-sm font-medium">{label}{!required && <span className="font-normal text-muted-foreground"> (optional)</span>}</label>
      {children({ id: cid, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${cid}-note` : undefined })}
      {note && <p id={`${cid}-note`} className={cn("text-sm", error ? "text-ds-danger-ink" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}

export function Field({ label, hint, error, wide, id, className, ...props }: Meta & ComponentProps<"input">) {
  return <Wrap {...{ label, hint, error, wide, id }} required={props.required}>{(a) => <input {...props} {...a} className={cn(controlClass, "h-12", className)} />}</Wrap>;
}
export function SelectField({ label, hint, error, wide, id, className, children, ...props }: Meta & ComponentProps<"select">) {
  return <Wrap {...{ label, hint, error, wide, id }} required={props.required}>{(a) => <select {...props} {...a} className={cn(controlClass, "h-12", className)}>{children}</select>}</Wrap>;
}
export function TextareaField({ label, hint, error, id, className, ...props }: Meta & ComponentProps<"textarea">) {
  return <Wrap {...{ label, hint, error, id }} wide required={props.required}>{(a) => <textarea rows={4} {...props} {...a} className={cn(controlClass, "py-3", className)} />}</Wrap>;
}

export function CheckboxField({ label, className, ...props }: { label: ReactNode } & ComponentProps<"input">) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 py-1 text-sm leading-relaxed sm:col-span-2", className)}>
      <input type="checkbox" {...props} className="mt-0.5 size-5 shrink-0 accent-primary" /><span>{label}</span>
    </label>
  );
}

export function RadioCards({ legend, name, options, defaultValue, required }: { legend: string; name: string; defaultValue?: string; required?: boolean; options: { value: string; label: string; hint?: string }[] }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className="flex cursor-pointer gap-3 rounded-ds-control border border-ds-line-strong p-4 transition-colors duration-150 has-checked:border-primary has-checked:bg-accent">
            <input type="radio" name={name} value={o.value} defaultChecked={defaultValue === o.value} required={required} className="mt-0.5 size-4 accent-primary" />
            <span className="text-sm"><span className="block font-medium">{o.label}</span>{o.hint && <span className="text-muted-foreground">{o.hint}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FormAlert({ tone = "danger", title, children }: { tone?: Tone; title: string; children?: ReactNode }) {
  return <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-ds-control px-4 py-3 text-sm", toneClass(tone))}><p className="font-semibold">{title}</p>{children}</div>;
}

export function FormActions({ note, children }: { note?: string; children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted-foreground">{note}</p><div className="flex flex-col gap-3 sm:flex-row">{children}</div></div>;
}

/** Shows rows only when real values exist. Never pass placeholder account numbers. */
export function PaymentDetails({ amount, methods }: { amount: string; methods: { label: string; value?: string | null }[] }) {
  const ready = methods.filter((m) => m.value?.trim());
  if (!ready.length) return <div className="sm:col-span-2"><FormAlert tone="warning" title="Payment details are not available yet. Please contact KOBAEC before paying." /></div>;
  return (
    <dl className="rounded-ds-control bg-muted p-4 text-sm sm:col-span-2">
      <div className="flex justify-between gap-4 pb-3"><dt>Amount due</dt><dd className="text-base font-semibold tabular-nums">{amount}</dd></div>
      {ready.map((m) => <div key={m.label} className="grid gap-1 border-t border-border py-3 last:pb-0 sm:grid-cols-[9rem_1fr]"><dt className="text-muted-foreground">{m.label}</dt><dd className="break-words">{m.value}</dd></div>)}
    </dl>
  );
}
