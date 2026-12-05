import Image from "next/image";
import type { ReactNode } from "react";
import { Badge, type Tone } from "./badge";
import { ButtonLink } from "./button";
import { cn } from "./cn";
import { SealIcon } from "./icons";

export type ProfileCardProps = {
  name: string;
  description?: string;
  image?: { src: string; alt: string };
  /** "cover" for portraits, "contain" for agency logos. */
  fit?: "cover" | "contain";
  /** Pass true only when the database says this record is verified or active. */
  verified?: boolean;
  verifiedLabel?: string;
  /** Shown on the photo, in words. Use for suspended or expired records. */
  status?: { label: string; tone: Tone };
  stats?: { icon: ReactNode; label: string; value: string | number }[];
  action?: { href: string; label: string; icon?: "arrow" | "plus" };
  headingLevel?: "h2" | "h3";
  className?: string;
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export function ProfileCard({ name, description, image, fit = "cover", verified, verifiedLabel, status, stats = [], action, headingLevel: Heading = "h3", className }: ProfileCardProps) {
  return (
    <article className={cn("ds-profile w-full max-w-80 rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift", className)}>
      <div className="relative isolate flex aspect-[3/4.7] flex-col justify-end overflow-hidden rounded-ds-photo bg-muted">
        {status && <span className="absolute left-3 top-3 flex rounded-md bg-card"><Badge tone={status.tone}>{status.label}</Badge></span>}
        {image ? (
          <Image src={image.src} alt={image.alt} fill sizes="(min-width: 640px) 320px, 90vw"
            className={cn("ds-photo -z-10", fit === "cover" ? "object-cover object-top" : "object-contain p-10 pb-44")} />
        ) : (
          <span aria-hidden="true" className="absolute inset-x-0 top-[22%] -z-10 text-center text-5xl font-semibold text-muted-foreground">{initials(name)}</span>
        )}
        {/* Soft fade keeps text readable on any photo. */}
        <div className="bg-linear-to-t from-muted from-45% via-muted/90 via-65% to-transparent px-5 pt-32 pb-5">
          <Heading className="line-clamp-2 text-[1.375rem] font-semibold leading-tight tracking-tight">
            {name}
            {verified && <span className="ml-2 inline-block align-[-0.125em]"><SealIcon title={verifiedLabel} /></span>}
          </Heading>
          {description && <p className="mt-2 line-clamp-2 text-[0.9375rem] leading-snug text-foreground/80">{description}</p>}
          <div className="mt-5 flex min-h-11 items-center justify-between gap-3">
            <ul className="flex min-w-0 gap-4 text-sm font-medium text-muted-foreground">
              {stats.map((s) => (
                <li key={s.label} className="flex items-center gap-1.5 truncate">
                  {s.icon}<span className="sr-only">{s.label}: </span><span className="truncate">{s.value}</span>
                </li>
              ))}
            </ul>
            {action && <ButtonLink href={action.href} variant="pill" icon={action.icon ?? "arrow"} aria-label={`${action.label}: ${name}`}>{action.label}</ButtonLink>}
          </div>
        </div>
      </div>
    </article>
  );
}
