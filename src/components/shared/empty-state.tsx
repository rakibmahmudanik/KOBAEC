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
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-ds-card border border-dashed border-border bg-card text-center shadow-ds-card",
        compact ? "px-6 py-8" : "px-6 py-14",
        className,
      )}
    >
      <span className="mb-3 rounded-full bg-muted p-3 text-muted-foreground">
        <Icon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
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
