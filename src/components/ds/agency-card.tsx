import Image from "next/image";
import { Badge, type Tone } from "./badge";
import { ButtonLink } from "./button";
import { cn } from "./cn";
import { PinIcon, SealIcon } from "./icons";

export type AgencyCardProps = {
  name: string;
  city: string;
  membershipId: string;
  href: string;
  status: { label: string; tone: Tone };
  standing: { label: string; tone: Tone };
  /** True only when membership is active AND in good standing. */
  verified: boolean;
  logoSrc?: string;
  headingLevel?: "h2" | "h3";
  className?: string;
};

const BuildingIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 21V5a2 2 0 012-2h8a2 2 0 012 2v16M6 12H4a1 1 0 00-1 1v8h18v-9a1 1 0 00-1-1h-2M10 7h4M10 11h4M10 15h4M10 21v-3h4v3" />
  </svg>
);

export function AgencyCard({ name, city, membershipId, href, status, standing, verified, logoSrc, headingLevel: Heading = "h3", className }: AgencyCardProps) {
  const words = name.trim().split(/\s+/);
  const lastWord = words.pop() ?? name;
  const leadingWords = words.join(" ");

  return (
    <article
      className={cn(
        "ds-agency flex h-full w-full min-w-0 flex-col overflow-hidden rounded-ds-card border border-border bg-card p-1.5 shadow-ds-card hover:border-foreground/20 hover:shadow-ds-lift",
        className,
      )}
    >
      {/* Top framed inset logo showcase */}
      <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-ds-photo bg-muted px-6 py-5 sm:h-40">
        {logoSrc ? (
          <Image
            src={logoSrc}
            alt={`${name} logo`}
            fill
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
            className="object-contain p-5"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <span className="grid size-14 place-items-center rounded-ds-control border border-border bg-card text-primary shadow-ds-card">
              <BuildingIcon />
            </span>
          </div>
        )}
      </div>

      {/* White corporate card body */}
      <div className="flex flex-1 flex-col bg-card px-3.5 pt-4 pb-3.5 sm:px-4 sm:pb-4">
        <div className="flex items-start justify-between gap-3">
          <Heading className="line-clamp-2 text-[1.1875rem] font-bold leading-snug tracking-tight text-foreground">
            {verified ? (
              <>
                {leadingWords ? `${leadingWords} ` : null}
                <span className="whitespace-nowrap">
                  {lastWord}
                  <span className="ml-1.5 inline-block align-[-0.125em]">
                    <SealIcon title="Verified member in good standing" />
                  </span>
                </span>
              </>
            ) : (
              name
            )}
          </Heading>
          <span className="shrink-0 pt-0.5">
            <Badge tone={status.tone}>{status.label}</Badge>
          </span>
        </div>

        <p className="mt-1.5 flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground">
          <PinIcon />
          <span>{city}</span>
        </p>

        <dl className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border/70 pt-3.5 text-[0.8125rem]">
          <div className="flex items-baseline gap-1.5">
            <dt className="font-medium text-muted-foreground">ID No:</dt>
            <dd className="whitespace-nowrap font-mono text-xs font-semibold text-foreground">{membershipId}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="font-medium text-muted-foreground">Standing:</dt>
            <dd><Badge tone={standing.tone}>{standing.label}</Badge></dd>
          </div>
        </dl>

        <div className="mt-auto pt-5">
          <ButtonLink
            href={href}
            variant="primary"
            size="md"
            icon="arrow"
            className="w-full"
            aria-label={`View profile: ${name}`}
          >
            View profile
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
