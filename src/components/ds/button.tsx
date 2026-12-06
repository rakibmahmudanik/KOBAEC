import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { ArrowIcon, PlusIcon } from "./icons";

const base =
  "ds-btn inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium " +
  "transition-[background-color,box-shadow,opacity,transform] duration-150 ease-ds active:scale-[0.98] " +
  "disabled:pointer-events-none disabled:opacity-50";

const variants = {
  primary: "rounded-ds-control bg-primary text-primary-foreground hover:opacity-90",
  secondary: "rounded-ds-control border border-border bg-card text-foreground shadow-ds-card hover:bg-accent",
  ghost: "rounded-ds-control text-foreground hover:bg-accent",
  danger: "rounded-ds-control bg-destructive text-destructive-foreground hover:opacity-90",
  /** Compact secondary button used inside profile cards. */
  pill: "rounded-ds-control border border-border bg-card text-foreground shadow-ds-card hover:bg-accent",
} as const;

const sizes = { sm: "h-9 px-3.5", md: "h-11 px-5", lg: "h-12 px-6 text-base" } as const;

export type ButtonStyle = { variant?: keyof typeof variants; size?: keyof typeof sizes; className?: string };
export const buttonClass = ({ variant = "primary", size = "md", className }: ButtonStyle = {}) => cn(base, variants[variant], sizes[size], className);

type Extra = { icon?: "arrow" | "plus"; children: ReactNode };
const content = ({ icon, children }: Extra) => (
  <>
    {children}
    {icon === "arrow" && <ArrowIcon className="ds-arrow" />}
    {icon === "plus" && <PlusIcon />}
  </>
);

export function Button({ variant, size, className, icon, children, type = "button", ...props }: ComponentProps<"button"> & ButtonStyle & Extra) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props}>{content({ icon, children })}</button>;
}

export function ButtonLink({ variant, size, className, icon, children, prefetch = false, ...props }: ComponentProps<typeof Link> & ButtonStyle & Extra) {
  return <Link prefetch={prefetch} className={buttonClass({ variant, size, className })} {...props}>{content({ icon, children })}</Link>;
}
