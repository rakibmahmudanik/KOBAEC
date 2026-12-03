import type { ReactNode } from "react";
import { cn } from "./cn";
import { tones, type Tone } from "./status-badge";

export function Notice({ tone = "info", title, children }: { tone?: Tone; title: string; children?: ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-card px-4 py-3 text-small", tones[tone])}>
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1">{children}</div>}
    </div>
  );
}
