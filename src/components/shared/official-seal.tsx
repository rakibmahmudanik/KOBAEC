import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Generates a smooth, symmetrical 8-lobed scalloped seal path centered at (cx, cy),
 * matching an official institutional accreditation seal.
 */
function buildScallopedPath(cx: number, cy: number, lobes: number, baseR: number, amp: number) {
  const steps = lobes * 16;
  const pts: [number, number][] = [];

  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
    const r = baseR + amp * Math.cos(lobes * (angle + Math.PI / 2));
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    pts.push([Number(x.toFixed(2)), Number(y.toFixed(2))]);
  }

  return (
    pts
      .map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x} ${y}`)
      .join(" ") + " Z"
  );
}

/** Generates a crisp 5-point star centered at (cx, cy) with outer radius rOut. */
function buildStarPath(cx: number, cy: number, rOut: number, rIn: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = (cx + r * Math.cos(angle)).toFixed(2);
    const y = (cy + r * Math.sin(angle)).toFixed(2);
    pts.push(`${i === 0 ? "M" : "L"} ${x} ${y}`);
  }
  return pts.join(" ") + " Z";
}

/** Places 3 stars along the text-band midline radius r at centerDeg (center larger, flanks smaller). */
function buildStarCluster(cx: number, cy: number, r: number, centerDeg: number) {
  const offsets = [
    { deg: centerDeg - 11.5, rOut: 4.4, rIn: 1.9 },
    { deg: centerDeg, rOut: 6.4, rIn: 2.7 },
    { deg: centerDeg + 11.5, rOut: 4.4, rIn: 1.9 },
  ];

  return offsets.map(({ deg, rOut, rIn }) => {
    const rad = (deg * Math.PI) / 180;
    const sx = cx + r * Math.cos(rad);
    const sy = cy + r * Math.sin(rad);
    return buildStarPath(sx, sy, rOut, rIn);
  });
}

const SCALLOP_OUTER_PATH = buildScallopedPath(150, 150, 8, 129, 10);
const LEFT_STARS = buildStarCluster(150, 150, 86, 180);
const RIGHT_STARS = buildStarCluster(150, 150, 86, 0);

export function OfficialSeal({
  topText = "KOBAEC OFFICIAL",
  bottomText = "MEMBER NO",
  className,
}: {
  topText?: string;
  bottomText?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative grid size-72 shrink-0 select-none place-items-center sm:size-80 lg:size-96",
        className,
      )}
      aria-label={`${topText} — ${bottomText}`}
    >
      {/* Outer scalloped seal: draws in smoothly on load, then rotates continuously */}
      <svg
        viewBox="0 0 300 300"
        className="kb-seal-spin absolute inset-0 size-full text-brand-800 dark:text-brand-200"
        aria-hidden="true"
      >
        <path
          d={SCALLOP_OUTER_PATH}
          pathLength={1}
          className="kb-seal-draw fill-card"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      </svg>

      {/* Inner concentric rings (draw in) + circular text & 3-star clusters (rotate into place) */}
      <svg
        viewBox="0 0 300 300"
        className="relative z-10 size-full text-brand-900 dark:text-brand-100"
        aria-hidden="true"
      >
        <defs>
          {/* Exact midline radius r = 86 between outer ring (104) and inner ring (68) */}
          <path
            id="kobaec-seal-top-arc"
            d="M 64,150 A 86,86 0 1,1 236,150"
          />
          <path
            id="kobaec-seal-bottom-arc"
            d="M 64,150 A 86,86 0 1,0 236,150"
          />
        </defs>

        {/* Crisp institutional rings framing the circular text band */}
        <circle
          cx="150"
          cy="150"
          r="104"
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.75"
          className="kb-seal-ring-draw"
        />
        <circle
          cx="150"
          cy="150"
          r="68"
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          className="kb-seal-ring-draw"
        />

        {/* Rotating entrance group for circular text + 3-star clusters */}
        <g className="kb-seal-text-in">
          {/* 3-star clusters on left (9 o'clock) and right (3 o'clock) */}
          {[...LEFT_STARS, ...RIGHT_STARS].map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="currentColor"
              fillOpacity={idx % 3 === 1 ? 0.85 : 0.6}
            />
          ))}

          {/* Top arc text — Caladea serif, dead-center between both rings */}
          <text
            fill="currentColor"
            fontSize="18"
            fontWeight="700"
            letterSpacing="3"
            dominantBaseline="central"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            <textPath
              href="#kobaec-seal-top-arc"
              startOffset="50%"
              textAnchor="middle"
            >
              {topText.toUpperCase()}
            </textPath>
          </text>

          {/* Bottom arc text — crisp sans-serif, dead-center between both rings */}
          <text
            fill="currentColor"
            fillOpacity="0.85"
            fontSize="14.5"
            fontWeight="600"
            letterSpacing="3"
            dominantBaseline="central"
          >
            <textPath
              href="#kobaec-seal-bottom-arc"
              startOffset="50%"
              textAnchor="middle"
            >
              {bottomText.toUpperCase()}
            </textPath>
          </text>
        </g>
      </svg>

      {/* Center medallion with original KOBAEC logo (no shadow) */}
      <div className="kb-seal-logo-in absolute z-20 grid size-28 place-items-center rounded-full border border-border bg-card p-4 sm:size-32 sm:p-4 lg:size-36 lg:p-5">
        <div className="relative size-full">
          <Image
            src="/kobaec-logo.png"
            alt="KOBAEC official logo"
            fill
            sizes="120px"
            priority
            className="object-contain"
          />
        </div>
      </div>
    </div>
  );
}
