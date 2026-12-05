import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: React.ElementType;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center rounded-ds-card border border-dashed border-border bg-card px-6 py-8 text-center shadow-ds-card",
          className,
        )}
      >
        <span className="mb-3 rounded-full bg-muted p-3 text-muted-foreground">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-base font-semibold">{title}</p>
        {description && (
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
        {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift",
        className,
      )}
    >
      <div className="flex flex-col items-center justify-center rounded-ds-photo bg-muted px-6 py-14 text-center">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-ds-card">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <p className="text-base font-semibold">{title}</p>
        {description && (
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
        {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
      </div>
    </div>
  );
}
