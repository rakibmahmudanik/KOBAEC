import Link from "next/link";
import type { ReactNode } from "react";
import type { Tone } from "./badge";
import { cn } from "./cn";
import { ArrowIcon, CalendarIcon, PinIcon } from "./icons";
import { ProfileCard } from "./profile-card";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-ds-card border border-border bg-card p-5 shadow-ds-card sm:p-6", className)}>{children}</div>;
}

export function CardGrid({ children, min = "18rem" }: { children: ReactNode; min?: string }) {
  return <div className="grid justify-items-center gap-5 sm:gap-6" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))` }}>{children}</div>;
}

export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="w-full"><h3 className="text-base font-semibold">{title}</h3><div className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</div></Card>;
}

/** News and policy entries: whole card is one link. */
export function LinkCard({ href, title, meta, summary }: { href: string; title: string; meta?: string; summary?: string }) {
  return (
    <Link href={href} prefetch={false} className="ds-btn flex w-full items-start justify-between gap-4 rounded-ds-card border border-border bg-card p-5 shadow-ds-card transition-colors duration-150 hover:bg-accent">
      <span>
        {meta && <span className="block text-xs text-muted-foreground">{meta}</span>}
        <span className="mt-1 block font-semibold">{title}</span>
        {summary && <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{summary}</span>}
      </span>
      <ArrowIcon className="ds-arrow mt-1 shrink-0 text-muted-foreground" />
    </Link>
  );
}

/** Renders nothing for zero, so empty counters never show. */
export function StatCard({ label, value }: { label: string; value: number }) {
  if (!value) return null;
  return <Card className="w-full"><p className="text-3xl font-semibold tabular-nums tracking-tight">{value}</p><p className="mt-1 text-sm text-muted-foreground">{label}</p></Card>;
}

export function MemberCard({ name, href, city, validUntil, summary, logo, active, status }: { name: string; href: string; city: string; validUntil?: string; summary?: string; logo?: string; active: boolean; status?: { label: string; tone: Tone } }) {
  return (
    <ProfileCard name={name} description={summary} fit="contain" image={logo ? { src: logo, alt: `${name} logo` } : undefined}
      status={status} verified={active} verifiedLabel="Active KOBAEC member"
      stats={[{ icon: <PinIcon />, label: "City", value: city }, ...(validUntil ? [{ icon: <CalendarIcon />, label: "Valid until", value: validUntil }] : [])]}
      action={{ href, label: "View" }} />
  );
}
