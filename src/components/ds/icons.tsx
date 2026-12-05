import type { SVGProps } from "react";

const Svg = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p} />
);
export const ArrowIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const PinIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 21s7-6.2 7-11.5a7 7 0 10-14 0C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>;
export const CalendarIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Svg>;
export const UploadIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></Svg>;

/** Green verification seal. Render only for records that are verified in the database. */
export const SealIcon = ({ title = "Verified" }: { title?: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" role="img" aria-label={title} className="shrink-0 text-success">
    <g fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="4.5" /><rect x="4" y="4" width="16" height="16" rx="4.5" transform="rotate(45 12 12)" /></g>
    <path d="M8 12.3l2.6 2.6L16.2 9.4" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
