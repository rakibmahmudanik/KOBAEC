import { SITE } from "./metadata";

/** JSON-LD needs a raw script tag. "<" is escaped so data cannot close it. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const organizationSchema = (email: string, logoPath: string) => ({
  "@context": "https://schema.org", "@type": "Organization", name: SITE.legalName, alternateName: SITE.name,
  url: SITE.url, logo: new URL(logoPath, SITE.url).toString(), email,
  address: { "@type": "PostalAddress", addressLocality: "Dhaka", addressCountry: "BD" },
});

export const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name, item: new URL(i.path, SITE.url).toString() })),
});

export const articleSchema = (a: { title: string; path: string; published: Date | string; updated?: Date | string }) => {
  const published = new Date(a.published).toISOString();
  const modified = new Date(a.updated ?? a.published).toISOString();
  return {
    "@context": "https://schema.org", "@type": "NewsArticle", headline: a.title, mainEntityOfPage: new URL(a.path, SITE.url).toString(),
    datePublished: published, dateModified: modified,
    publisher: { "@type": "Organization", name: SITE.legalName },
  };
};
