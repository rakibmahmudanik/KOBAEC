import { cn, relativeTime, formatDateTime } from "@/lib/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { Activity } from "lucide-react";

export type TimelineItem = {
  id: string;
  title: string;
  description?: string | null;
  actor?: string | null;
  timestamp: Date | string;
  tone?: "default" | "success" | "warning" | "danger" | "info";
  icon?: React.ElementType;
};

export function ActivityTimeline({
  items,
  emptyTitle = "No activity yet",
  className,
}: {
  items: TimelineItem[];
  emptyTitle?: string;
  className?: string;
}) {
  if (items.length === 0) {
    return <EmptyState icon={Activity} title={emptyTitle} compact />;
  }

  const dotTone = {
    default: "bg-muted-foreground",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-red-500",
    info: "bg-blue-500",
  };

  return (
    <ol className={cn("relative space-y-4", className)}>
      {/* Connector rail behind the dots. */}
      <span
        className="absolute left-[5px] top-2 bottom-2 w-px bg-border"
        aria-hidden="true"
      />

      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.id} className="relative flex gap-3 pl-6">
            <span
              className={cn(
                "absolute left-0 top-1.5 size-[11px] rounded-full ring-4 ring-card",
                dotTone[item.tone ?? "default"],
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 text-sm">
                {Icon && <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />}
                <span className="font-medium">{item.title}</span>
              </p>
              {item.description && (
                <p className="mt-0.5 text-sm text-muted-foreground">{item.description}</p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                {item.actor && <span className="font-medium">{item.actor} · </span>}
                <time
                  dateTime={new Date(item.timestamp).toISOString()}
                  title={formatDateTime(item.timestamp)}
                >
                  {relativeTime(item.timestamp)}
                </time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
