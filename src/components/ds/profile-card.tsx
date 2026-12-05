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
  /** Tighter spacing for 5-column desktop grids so all 5 cards fit without clipping. */
  compact?: boolean;
  /** Subtle architectural focal framing for the center card in a symmetrical row. */
  focal?: boolean;
  className?: string;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export function ProfileCard({
  name,
  description,
  image,
  fit = "cover",
  verified,
  verifiedLabel,
  status,
  stats = [],
  action,
  headingLevel: Heading = "h3",
  compact = false,
  focal = false,
  className,
}: ProfileCardProps) {
  return (
    <article
      className={cn(
        "ds-profile relative w-full max-w-80 rounded-ds-frame border bg-card p-[7px] transition-transform duration-150 ease-ds",
        focal
          ? "border-brand-600/40 shadow-ds-lift ring-2 ring-brand-500/20 lg:-translate-y-2 dark:border-brand-400/40 dark:ring-brand-400/25"
          : "border-border shadow-ds-lift",
        className,
      )}
    >
      {/* Subtle architectural top hairline accent for symmetrical center balance */}
      {focal && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 z-10 h-[2px] rounded-full bg-linear-to-r from-transparent via-brand-600/75 to-transparent dark:via-brand-300/75"
        />
      )}

      <div
        className={cn(
          "relative isolate flex aspect-[3/4.7] flex-col justify-end overflow-hidden rounded-ds-photo bg-muted",
          fit === "cover" &&
            image &&
            "bg-[radial-gradient(circle_at_50%_24%,oklch(0.96_0.008_250),oklch(0.86_0.016_250)_78%)] dark:bg-[radial-gradient(circle_at_50%_24%,oklch(0.32_0.025_250),oklch(0.20_0.02_250)_80%)]",
          focal &&
            "bg-[radial-gradient(ellipse_at_top,oklch(0.52_0.11_250_/_0.14),transparent_65%)]",
        )}
      >
        {status && (
          <span className="absolute left-3 top-3 flex rounded-md bg-card">
            <Badge tone={status.tone}>{status.label}</Badge>
          </span>
        )}
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={
              compact
                ? "(min-width: 1024px) 230px, (min-width: 640px) 280px, 90vw"
                : "(min-width: 640px) 320px, 90vw"
            }
            className={cn(
              "ds-photo -z-10",
              fit === "cover"
                ? "object-cover object-top"
                : "object-contain p-10 pb-44",
            )}
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-x-0 -z-10 text-center font-semibold",
              compact ? "top-[20%] text-4xl" : "top-[22%] text-5xl",
              focal
                ? "text-brand-700/70 dark:text-brand-300/70"
                : "text-muted-foreground",
            )}
          >
            {initials(name)}
          </span>
        )}

        {/* Soft fade keeps text legible across any portrait background. */}
        <div
          className={cn(
            "bg-linear-to-t from-muted from-45% via-muted/90 via-65% to-transparent",
            compact ? "px-4 pt-24 pb-4" : "px-5 pt-32 pb-5",
          )}
        >
          <Heading
            className={cn(
              "line-clamp-2 font-semibold leading-tight tracking-tight",
              compact ? "text-lg" : "text-[1.375rem]",
            )}
          >
            {name}
            {verified && (
              <span className="ml-1.5 inline-block align-[-0.125em]">
                <SealIcon title={verifiedLabel} />
              </span>
            )}
          </Heading>
          {description && (
            <p
              className={cn(
                "mt-1.5 line-clamp-2 leading-snug text-foreground/80",
                compact ? "text-sm" : "mt-2 text-[0.9375rem]",
              )}
            >
              {description}
            </p>
          )}
          <div
            className={cn(
              "flex min-h-10 items-center justify-between gap-2",
              compact ? "mt-3.5" : "mt-5 min-h-11 gap-3",
            )}
          >
            <ul
              className={cn(
                "flex min-w-0 flex-wrap gap-x-3 gap-y-1 font-medium text-muted-foreground",
                compact ? "text-xs" : "gap-4 text-sm",
              )}
            >
              {stats.map((s) => (
                <li key={s.label} className="flex items-center gap-1.5 truncate">
                  {s.icon}
                  <span className="sr-only">{s.label}: </span>
                  <span className="truncate">{s.value}</span>
                </li>
              ))}
            </ul>
            {action && (
              <ButtonLink
                href={action.href}
                variant="pill"
                size={compact ? "sm" : "md"}
                icon={action.icon ?? "arrow"}
                aria-label={`${action.label}: ${name}`}
              >
                {action.label}
              </ButtonLink>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
