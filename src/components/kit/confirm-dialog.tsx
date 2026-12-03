"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";
import { Field } from "./field";

/** For destructive actions. The server action must still authorise and validate. */
export function ConfirmDialog({ trigger, title, consequences, confirmLabel, requireText, action, children }: {
  trigger: string; title: string; consequences: string; confirmLabel: string;
  requireText?: string; action: (data: FormData) => void | Promise<void>; children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [typed, setTyped] = useState("");
  return (
    <>
      <Button variant="danger" onClick={() => ref.current?.showModal()}>{trigger}</Button>
      <dialog ref={ref} aria-labelledby={titleId} onClose={() => setTyped("")} className="m-auto w-full max-w-md rounded-card border bg-card p-6 text-foreground shadow-overlay open:animate-kb-enter">
        <h2 id={titleId} className="text-h3 font-semibold">{title}</h2>
        <p className="mt-2 text-small text-muted-foreground">{consequences}</p>
        <form action={action} className="mt-4 grid gap-4">
          {children}
          {requireText && <Field label={`Type "${requireText}" to confirm`} required value={typed} onChange={(e) => setTyped(e.target.value)} />}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => ref.current?.close()}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={!!requireText && typed !== requireText}>{confirmLabel}</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
