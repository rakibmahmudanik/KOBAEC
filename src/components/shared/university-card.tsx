import Link from "next/link";
import { GraduationCap, MapPin, Globe } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, humanizeEnum } from "@/lib/utils";

/**
 * Partner status is the single most decision-relevant fact about a
 * university, so it drives the card's colour rather than sitting as one badge
 * among many. Blacklisted institutions are marked unmissably.
 */
const PARTNER_TONE: Record<
  string,
  { badge: "success" | "info" | "neutral" | "danger"; border?: string }
> = {
  OFFICIAL_PARTNER: { badge: "success", border: "border-emerald-200 dark:border-emerald-900" },
  APPLIED_THROUGH_AGENCY: { badge: "info" },
  NOT_PARTNER: { badge: "neutral" },
  BLACKLISTED: { badge: "danger", border: "border-red-300 dark:border-red-800" },
};

const LEVEL_LABEL: Record<string, string> = {
  KLP: "KLP",
  EAP: "EAP",
  BACHELOR: "Bachelor",
  MASTERS: "Master's",
  PHD: "PhD",
};

export function UniversityCard({
  university,
  basePath,
}: {
  university: {
    id: string;
    slug: string;
    name: string;
    koreanName: string | null;
    city: string;
    website: string | null;
    partnerStatus: string;
    intakeMonths: string[];
    topikRequirement: string | null;
    programs: { id: string; level: string }[];
  };
  basePath: string;
}) {
  const tone = PARTNER_TONE[university.partnerStatus] ?? PARTNER_TONE.NOT_PARTNER;

  // De-duplicate levels — five bachelor programmes is still one "Bachelor" chip.
  const levels = Array.from(new Set(university.programs.map((p) => p.level)));

  return (
    <Link href={`${basePath}/${university.slug}`} className="group block h-full">
      <Card
        className={cn("h-full transition-shadow group-hover:shadow-md", tone.border)}
      >
        <CardContent className="flex h-full flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
              <GraduationCap className="size-5" aria-hidden="true" />
            </span>
            <Badge variant={tone.badge}>{humanizeEnum(university.partnerStatus)}</Badge>
          </div>

          <h3 className="mt-3 font-semibold leading-snug group-hover:text-primary">
            {university.name}
          </h3>
          {university.koreanName && (
            <p className="mt-0.5 text-sm text-muted-foreground">{university.koreanName}</p>
          )}

          <p className="mt-1.5 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden="true" />
            {university.city}
          </p>

          {levels.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {levels.map((level) => (
                <li key={level}>
                  <Badge variant="outline">{LEVEL_LABEL[level] ?? level}</Badge>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex-1" />

          <dl className="space-y-1.5 border-t border-border pt-3 text-xs">
            {university.intakeMonths.length > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Intakes</dt>
                <dd className="text-right font-medium">
                  {university.intakeMonths.join(", ")}
                </dd>
              </div>
            )}
            {university.topikRequirement && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">TOPIK</dt>
                <dd className="text-right font-medium">{university.topikRequirement}</dd>
              </div>
            )}
            {university.website && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Website</dt>
                <dd className="flex items-center gap-1 truncate font-medium">
                  <Globe className="size-3 shrink-0" aria-hidden="true" />
                  {university.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>
    </Link>
  );
}

export { LEVEL_LABEL };
