# SEO

- Each public page: unique title (about 60 characters), description (about 155), canonical via `pageMetadata`.
- `metadataBase` in root layout. `sitemap.ts` lists only public, published records. `robots.ts` blocks private areas.
- `noindex`: auth, portal, admin, account, application status, `/verify?id=` results.
- JSON-LD must match visible content: Organization (home), BreadcrumbList (detail), NewsArticle (news). No invented ratings.
- Semantic HTML: `header nav main section article footer`; one `h1`; ordered headings.
- Real links (`<Link>`) for navigation; descriptive text; image `alt`.
- Server render all indexable content. Never load it only on the client.
- Slugs stay stable; redirect when changed. Missing records call `notFound()`.
- Social image 1200x630. `lang="bn"` on Bangla; `hreflang` only with real translated pages.
