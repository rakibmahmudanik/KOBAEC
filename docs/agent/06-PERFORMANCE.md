# Performance

Targets at 75th percentile: LCP <= 2.5s, INP <= 200ms, CLS <= 0.1. Measure before and after.

- Static or revalidated public pages; tag caches and revalidate on change.
- Verification and live membership status are never stale. Status changes revalidate directory and profiles.
- Prisma: explicit `select`, pagination, no queries in loops, `Promise.all` for independent reads, index from query plans.
- `next/image` with dimensions or `sizes`; `priority` only on the LCP image.
- `next/font`; no external font CSS.
- Dynamic import for charts, signature pad and heavy dialogs.
- Reserve space for async content (no layout shift). Placeholders are static.
- Keep client bundles small; check the build output and explain increases over 10 kB.
- Third-party scripts need approval and `next/script`.
