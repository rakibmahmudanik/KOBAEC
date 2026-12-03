import type { ReactNode } from "react";
import { cn } from "./cn";
import { StatusBadge } from "./status-badge";

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div>
      <p className="text-small font-medium">Step {current + 1} of {steps.length}: {steps[current]}</p>
      <progress max={steps.length} value={current + 1} aria-label="Application progress"
        className="mt-2 block h-1 w-full appearance-none overflow-hidden rounded-sm bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary" />
    </div>
  );
}

export function StandingChecklist({ checks }: { checks: { label: string; passed: boolean; reason?: string; fix?: ReactNode }[] }) {
  return (
    <ul className="rounded-card border bg-card">
      {checks.map((c) => (
        <li key={c.label} className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 last:border-0">
          <div>
            <p className="text-small font-medium">{c.label}</p>
            {!c.passed && c.reason && <p className="text-small text-muted-foreground">{c.reason}</p>}
          </div>
          <div className="flex items-center gap-3">{!c.passed && c.fix}<StatusBadge status={c.passed ? "VERIFIED" : "PENDING"} label={c.passed ? "Passed" : "Needs action"} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Timeline({ items }: { items: { title: string; date?: string; note?: string; state: "done" | "current" | "upcoming" }[] }) {
  return (
    <ol>
      {items.map((i) => (
        <li key={i.title} aria-current={i.state === "current" ? "step" : undefined}
          className={cn("border-l-2 py-2 pl-4", i.state === "upcoming" ? "text-muted-foreground" : "border-l-primary")}>
          <p className={cn("text-small", i.state === "current" && "font-semibold")}>{i.title}{i.state === "current" && " (current)"}</p>
          {(i.date || i.note) && <p className="text-caption text-muted-foreground">{[i.date, i.note].filter(Boolean).join(" · ")}</p>}
        </li>
      ))}
    </ol>
  );
}
