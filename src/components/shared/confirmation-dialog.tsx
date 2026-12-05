"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";

/**
 * Guard rail for irreversible actions (suspension, termination, deletion).
 *
 * `confirmText` forces the operator to type the subject's name before the
 * button enables — the same pattern GitHub uses for repository deletion, and
 * deliberate friction for actions with legal consequences for a member.
 */
export function ConfirmationDialog({
  trigger,
  title,
  description,
  warning,
  confirmLabel = "Confirm",
  confirmText,
  destructive = false,
  requireReason = false,
  reasonLabel = "Reason",
  action,
  hiddenFields = {},
}: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  warning?: string;
  confirmLabel?: string;
  confirmText?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  action: (formData: FormData) => void | Promise<void>;
  hiddenFields?: Record<string, string>;
}) {
  const [typed, setTyped] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const matches = !confirmText || typed.trim() === confirmText;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTyped("");
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form action={action}>
          {Object.entries(hiddenFields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}

          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <DialogBody className="space-y-4">
            {warning && (
              <Alert variant={destructive ? "destructive" : "warning"}>{warning}</Alert>
            )}

            {requireReason && (
              <Field label={reasonLabel} htmlFor="reason" required>
                <Textarea
                  id="reason"
                  name="reason"
                  required
                  rows={3}
                  placeholder="This is recorded in the audit log and shown to the member."
                />
              </Field>
            )}

            {confirmText && (
              <Field
                label={`Type "${confirmText}" to confirm`}
                htmlFor="confirm-text"
                required
              >
                <Input
                  id="confirm-text"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off"
                  placeholder={confirmText}
                />
              </Field>
            )}
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton
              disabled={!matches}
              variant={destructive ? "destructive" : "default"}
            >
              {confirmLabel}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Submit button wired to the enclosing form's pending state. */
export function SubmitButton({
  children,
  disabled,
  variant = "default",
  size,
  className,
  pendingLabel,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || pending}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {pending ? (pendingLabel ?? children) : children}
    </Button>
  );
}
