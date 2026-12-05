"use client";
import { useFormStatus } from "react-dom";
import { Button, type ButtonStyle } from "./button";

export function SubmitButton({
  label,
  pendingLabel,
  disabled,
  ...style
}: ButtonStyle & { label: string; pendingLabel: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={Boolean(disabled) || pending} {...style}>
      {pending ? pendingLabel : label}
    </Button>
  );
}
