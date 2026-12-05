# Project map (agents keep this current)
Seeded on 5 Dec 2026 from owner documents and an agent report. Verify against the code.

| Area | Where |
|---|---|
| Public site | `src/app/(public)/` home, about, members, verify, policies, news, committee, contact, apply |
| Auth | `src/app/(auth)/`, `/account` |
| Member portal / admin | `src/app/portal/`, `src/app/admin/` |
| Mutations | `src/actions/` |
| Permissions, session | `src/lib/permissions.ts`, `src/lib/session.ts` |
| Standing engine | `src/lib/good-standing.ts` (six checks) |
| Complaint access | `src/lib/complaint-access.ts` |
| Components | `src/components/ui`, `ds`, `shared`, `layout`, `motion` |
| Styles | `src/app/globals.css`, `src/styles/ui-kit.css`, `motion.css` |
| SEO | `src/lib/seo/`, `src/app/sitemap.ts`, `robots.ts` |

Commands: check `package.json` for lint, typecheck, build, dev and database scripts.
Existing docs in the repo (COMPLIANCE, PERMISSIONS, ROUTES, STUDENT-REGISTER) describe business rules.
