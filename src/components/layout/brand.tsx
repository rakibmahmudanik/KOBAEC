import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * KOBAEC brand assets.
 *
 * Two forms, both derived from the supplied logo:
 *
 *   KobaecMark      square tile for tight slots (sidebar header, mobile bar).
 *                   The lockup letterboxed on white — the crescent cannot be
 *                   isolated because the wordmark sits inside its arc, and a
 *                   crop that avoids the letters truncates the curve into a
 *                   plain "C".
 *
 *   KobaecWordmark  the full lockup, for anywhere with room to read it. The
 *                   image already carries the name, so no text is set beside
 *                   it — that would print "KOBAEC" twice.
 *
 * The lockup PNG has a transparent ground so it sits on light and dark
 * surfaces alike; the tile keeps a white ground so the navy stays legible
 * against the dark sidebar.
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
        className="object-contain p-0.5"
        priority
      />
    </span>
  );
}

export function KobaecWordmark({
  className,
  showTagline = false,
}: {
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <span className={cn("flex flex-col gap-1.5", className)}>
      <Image
        src="/kobaec-logo.png"
        alt="KOBAEC — Korea Bangladesh Education Council"
        width={960}
        height={719}
        priority
        className="h-11 w-auto"
      />
      {showTagline && (
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Korea–Bangladesh Education Consultancies
        </span>
      )}
    </span>
  );
}
