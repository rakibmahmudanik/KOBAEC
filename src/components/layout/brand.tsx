import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * KOBAEC brand assets.
 *
 * The logo keeps its white ground, so both forms render on a white plate with
 * rounded corners. On light pages that reads as the logo sitting on the page;
 * on the dark sidebar and in dark mode it reads as a deliberate logo plate
 * rather than a graphic that forgot its background.
 *
 *   KobaecMark      square plate for tight slots (sidebar header, mobile bar)
 *   KobaecWordmark  the full lockup, anywhere with room to read it
 *
 * The lockup already carries the name, so no text is set beside it — that
 * would print "KOBAEC" twice.
 */

export function KobaecMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-lg bg-white",
        className,
      )}
    >
      <Image
        src="/kobaec-tile.png"
        alt=""
        fill
        sizes="64px"
        className="object-contain"
        priority
      />
    </span>
  );
}

export function KobaecWordmark({
  className,
  logoClassName,
  showTagline = false,
}: {
  className?: string;
  logoClassName?: string;
  showTagline?: boolean;
}) {
  return (
    <span className={cn("flex flex-col gap-1.5", className)}>
      <span className="w-fit overflow-hidden rounded-md bg-white">
        <Image
          src="/kobaec-logo.png"
          alt="KOBAEC — Korea Bangladesh Education Council"
          width={1066}
          height={825}
          sizes="160px"
          priority
          className={cn("h-11 w-auto", logoClassName)}
        />
      </span>
      {showTagline && (
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Korea Bangladesh Education Council
        </span>
      )}
    </span>
  );
}
