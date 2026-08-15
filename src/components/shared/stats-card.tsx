import Link from "next/link";
import { ArrowRight, TrendingUp, TrendingDown } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatsCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
  tone = "default",
  trend,
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ElementType;
  href?: string;
  /** Tone signals urgency — reserve "danger"/"warning" for items needing action. */
  tone?: "default" | "success" | "warning" | "danger" | "info";
  trend?: { value: number; label: string };
  className?: string;
}) {
  const toneRing = {
    default: "bg-muted text-muted-foreground",
    success: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    warning: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
    danger: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400",
    info: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400",
  }[tone];

  const body = (
    <Card
      className={cn(
        "p-5 transition-shadow",
        href && "hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
          {(hint || trend) && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {trend && (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 font-medium",
                    trend.value >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-red-600 dark:text-red-400",
                  )}
                >
                  {trend.value >= 0 ? (
                    <TrendingUp className="size-3" />
                  ) : (
                    <TrendingDown className="size-3" />
                  )}
                  {Math.abs(trend.value)}%
                </span>
              )}
              <span>{trend?.label ?? hint}</span>
            </div>
          )}
        </div>

        {Icon && (
          <span className={cn("rounded-lg p-2", toneRing)}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>

      {href && (
        <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
          View <ArrowRight className="size-3" aria-hidden="true" />
        </span>
      )}
    </Card>
  );

  return href ? (
    <Link href={href} className="block focus-visible:rounded-xl">
      {body}
    </Link>
  ) : (
    body
  );
}
