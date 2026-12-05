import type { Metadata } from "next";

export const SITE = { name: "KOBAEC", url: "https://www.kobaec.com", legalName: "Korea Bangladesh Education Council" } as const;

/** Per page: export const metadata = pageMetadata({ title: "Member agencies", description: "...", path: "/members" }) */
export function pageMetadata({ title, description, path, noIndex }: { title: string; description: string; path: string; noIndex?: boolean }): Metadata {
  const full = title.includes(SITE.name) ? title : `${title} · ${SITE.name}`;
  return {
    title: { absolute: full },
    description,
    alternates: { canonical: new URL(path, SITE.url).toString() },
    openGraph: { title: full, description, url: new URL(path, SITE.url).toString(), siteName: SITE.name, type: "website" },
    twitter: { card: "summary_large_image", title: full, description },
    robots: noIndex ? { index: false, follow: false } : undefined,
  };
}
