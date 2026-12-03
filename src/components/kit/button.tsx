import type { ComponentProps } from "react";
import { cn } from "./cn";

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap " +
  "transition-[background-color,opacity,transform] duration-[120ms] ease-standard active:translate-y-px " +
  "disabled:pointer-events-none disabled:opacity-50";

const variants = {
  primary: "bg-primary text-primary-foreground hover:opacity-90",
  secondary: "border border-input bg-card text-foreground hover:bg-accent",
  ghost: "text-foreground hover:bg-accent",
  danger: "bg-destructive text-destructive-foreground hover:opacity-90",
} as const;

const sizes = { sm: "h-9 px-3 text-small", md: "h-11 px-4 text-small", lg: "h-12 px-5 text-body" } as const;

type Options = { variant?: keyof typeof variants; size?: keyof typeof sizes; className?: string };

export function buttonClass({ variant = "primary", size = "md", className }: Options = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Options) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}
