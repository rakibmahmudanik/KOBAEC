import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "./cards";
import { cn } from "./cn";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

export function SectionHeading({ title, description, action, as: As = "h2" }: { title: string; description?: string; action?: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <As className={cn("text-balance font-semibold tracking-tight", As === "h1" ? "text-3xl sm:text-4xl" : "text-2xl")}>{title}</As>
        {description && <p className="mt-2 leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
      <ol className="flex flex-wrap gap-2">
        {items.map((i, n) => (
          <li key={i.label} className="flex gap-2">
            {n > 0 && <span aria-hidden="true">/</span>}
            {i.href ? <Link href={i.href} className="hover:text-foreground">{i.label}</Link> : <span aria-current="page" className="text-foreground">{i.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <Card className="w-full py-12 text-center sm:py-14">
      <p className="text-lg font-semibold">{title}</p>
      {description && <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </Card>
  );
}
