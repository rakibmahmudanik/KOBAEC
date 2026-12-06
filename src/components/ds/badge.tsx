import { cn } from "./cn";

const tones = {
  success: "bg-ds-success-soft text-ds-success-ink",
  warning: "bg-ds-warning-soft text-ds-warning-ink",
  danger: "bg-ds-danger-soft text-ds-danger-ink",
  info: "bg-ds-info-soft text-ds-info-ink",
  neutral: "bg-muted text-muted-foreground",
} as const;
export type Tone = keyof typeof tones;
export const toneClass = (tone: Tone) => tones[tone];

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: string }) {
  return <span className={cn("inline-flex items-center rounded-ds-control px-2 py-1 text-xs font-medium leading-none", tones[tone])}>{children}</span>;
}
