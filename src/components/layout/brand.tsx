import { cn } from "@/lib/utils";

/**
 * KOBAEC mark — an inline SVG rather than an image file so it stays crisp at
 * every size, needs no network request, and inherits currentColor in both
 * themes. The form is a shield (standards, verification) enclosing a linked
 * pair of arcs for the Bangladesh–Korea corridor.
 */
export function KobaecMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      role="img"
      aria-label="KOBAEC"
    >
      <path
        d="M20 2.5 34.5 7.2v13.4c0 8.3-5.7 14.6-14.5 17.9C11.2 35.2 5.5 28.9 5.5 20.6V7.2L20 2.5Z"
        className="fill-brand-800 dark:fill-brand-600"
      />
      <path
        d="M20 2.5 34.5 7.2v13.4c0 8.3-5.7 14.6-14.5 17.9C11.2 35.2 5.5 28.9 5.5 20.6V7.2L20 2.5Z"
        className="stroke-brand-900/30 dark:stroke-brand-300/30"
        strokeWidth="1"
      />
      <path
        d="M13.5 24.5c0-5 2.9-8.5 6.5-8.5s6.5 3.5 6.5 8.5"
        className="stroke-white"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="13" r="2.6" className="fill-white" />
    </svg>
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
    <span className={cn("flex items-center gap-2.5", className)}>
      <KobaecMark className="size-9" />
      <span className="leading-tight">
        <span className="block text-base font-bold tracking-tight">KOBAEC</span>
        {showTagline && (
          <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
            Korea–Bangladesh Education Consultancies
          </span>
        )}
      </span>
    </span>
  );
}
