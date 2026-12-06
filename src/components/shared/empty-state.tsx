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
        <span className="mb-3 grid size-10 place-items-center rounded-ds-control border border-border bg-muted text-muted-foreground">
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
        "flex flex-col items-center justify-center rounded-ds-card border border-border bg-card px-6 py-14 text-center shadow-ds-card",
        className,
      )}
    >
      <span className="mb-4 grid size-12 place-items-center rounded-ds-control border border-border bg-muted/60 text-primary">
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
  );
}
