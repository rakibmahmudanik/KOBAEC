import Image from "next/image";
import type { ReactNode } from "react";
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
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 21V5a2 2 0 012-2h8a2 2 0 012 2v16M6 12H4a1 1 0 00-1 1v8h18v-9a1 1 0 00-1-1h-2M10 7h4M10 11h4M10 15h4M10 21v-3h4v3" />
  </svg>
);

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0">
    <dt className="whitespace-nowrap text-sm text-muted-foreground">{label}</dt>
    <dd className="ml-auto text-right">{children}</dd>
  </div>
);

export function AgencyCard({ name, city, membershipId, href, status, standing, verified, logoSrc, headingLevel: Heading = "h3", className }: AgencyCardProps) {
  return (
    <article className={cn("ds-agency flex h-full w-full min-w-0 max-w-sm flex-col rounded-ds-frame border border-border bg-card p-[7px] shadow-ds-lift", className)}>
      <div className="flex flex-1 flex-col rounded-ds-photo bg-muted p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-card text-primary shadow-ds-card">
            {logoSrc ? <Image src={logoSrc} alt="" fill sizes="56px" className="object-contain p-2" /> : <BuildingIcon />}
          </span>
          <span className="flex [&>span]:rounded-full [&>span]:px-3 [&>span]:py-1.5"><Badge tone={status.tone}>{status.label}</Badge></span>
        </div>

        <Heading className="mt-5 line-clamp-2 text-[1.375rem] font-semibold leading-tight tracking-tight">
          {name}
          {verified && <span className="ml-2 inline-block align-[-0.125em]"><SealIcon title="Verified member in good standing" /></span>}
        </Heading>
        <p className="mt-1.5 flex items-center gap-1.5 text-[0.9375rem] text-muted-foreground"><PinIcon />{city}</p>

        <div className="mt-auto pt-5">
          <dl className="rounded-ds-card bg-card px-3.5 shadow-ds-card">
            <Row label="Membership ID"><span className="whitespace-nowrap font-mono text-[0.8125rem] font-medium">{membershipId}</span></Row>
            <Row label="Standing"><Badge tone={standing.tone}>{standing.label}</Badge></Row>
          </dl>
        </div>
      </div>

      <div className="px-1 pt-[7px] pb-px">
        <ButtonLink href={href} variant="pill" icon="arrow" className="w-full" aria-label={`View profile: ${name}`}>View profile</ButtonLink>
      </div>
    </article>
  );
}
