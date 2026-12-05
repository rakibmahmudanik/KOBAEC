# Worklog (newest first)
Format: date, task, files, checks run, not verified, owner input needed.

## 5 Dec 2026 — Align FilterBar, search, badges, and public cards with concentric card theme
- **Task:** Redesign `FilterBar`, `SearchInput`, `FilterSelect`, `EmptyState`, `Pagination`, and `Badge` (`ui/badge.tsx`) to match the `AgencyCard` concentric frame (`rounded-ds-frame p-[7px]` + `rounded-ds-photo bg-muted` + elevated `bg-card shadow-ds-card` pill controls), make `SearchInput` flex to fill the bar across public/portal/admin pages, and apply the concentric card theme to `/members`, `/members/[slug]`, `/verify`, `/news`, and `/` (`ValueCard` + Membership CTA).
- **Files:** `src/components/shared/filter-bar.tsx`, `src/components/shared/empty-state.tsx`, `src/components/shared/data-table.tsx`, `src/components/ui/badge.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/members/[slug]/page.tsx`, `src/app/(public)/verify/page.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/news/page.tsx`, `src/app/admin/applications/page.tsx`, `src/app/admin/audit/page.tsx`, `src/app/admin/documents/page.tsx`, `src/app/admin/members/page.tsx`, `src/app/admin/universities/page.tsx`, `src/app/admin/users/page.tsx`, `src/app/admin/visa/page.tsx`, `src/app/portal/discussions/page.tsx`, `src/app/portal/documents/page.tsx`, `src/app/portal/universities/page.tsx`, `src/app/portal/visa/page.tsx`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome inspection of `/members` (including interactive `Dhaka` city filter -> 3 results + `"Clear filters"` pill -> reset to 5 results), `/verify?id=KOBAEC-2026-001`, and `/` at `1280x800` and `360x800` (0 console errors, 0 failed network requests, `scrollWidth <= innerWidth`).
- **Not verified in this pass:** `npm run build` (not run while `next dev` is running), live browser inspection of `/members/[slug]`, `/news`, `/admin/*`, and `/portal/*` filter bars.

## 5 Dec 2026 — Capture KOBAEC public-card design language
- **Task:** Analyze the `/members` AgencyCard and `/executive-committee` ProfileCard patterns and document reusable visual guidance for future UI work without merging their distinct content roles.
- **Files:** `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** Documentation-only change; no code checks required.
- **Not verified:** No browser or visual regression check was run; this was a design-pattern review.

## 5 Dec 2026 — Widen overall public site layout containers
- **Task:** Widen main public layout containers from `max-w-6xl` (`1152px`) to `max-w-7xl` (`1280px`, matching `/executive-committee`), and step up inner public content pages proportionally (`max-w-4xl`/`max-w-5xl` to `max-w-5xl`/`max-w-6xl`/`max-w-7xl`) with consistent `lg:px-8` horizontal padding.
- **Files:** `src/components/layout/public-header.tsx`, `src/components/layout/public-footer.tsx`, `src/components/ds/page.tsx`, `src/app/(public)/loading.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/members/[slug]/page.tsx`, `src/app/(public)/about/page.tsx`, `src/app/(public)/policies/page.tsx`, `src/app/(public)/news/page.tsx`, `src/app/(public)/contact/page.tsx`, `src/app/(public)/apply/page.tsx`, `src/app/(public)/verify/page.tsx`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome check on `/`, `/members`, and `/about` at `1280x800` and `360x800` (header/notice/sections/footer aligned at `1280px` max-width, 0 console errors, 0 failed network requests, `scrollWidth <= innerWidth`).
- **Not verified in this pass:** `npm run build` (not run to avoid colliding with the running `next dev` process), live browser check on `/policies`, `/news`, `/contact`, `/apply`, `/verify`, and `/members/[slug]`.

## 5 Dec 2026 — Implement AgencyCard design for member cards
- **Task:** Add the `AgencyCard` design-system component and `.ds-agency` hover/reduced-motion CSS, export a shared status/standing presentation helper from `StatusBadge`, and render member agency cards with `AgencyCard` (passing each agency's `logoUrl` via `isPublicImageUrl`) on `/members` and `/`.
- **Files:** `src/components/ds/agency-card.tsx`, `src/components/ds/index.ts`, `src/styles/ui-kit.css`, `src/components/shared/status-badge.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/page.tsx`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome inspection of `http://localhost:3000/members` (5 cards: 4 Active + verified seal, 1 Suspended without seal) and `http://localhost:3000/` (4 cards) at `1280x800` and `360x800` (0 console/page errors, 0 failed network requests, no horizontal overflow or clipping).
- **Not verified in this pass:** `npm run build` (`prisma generate` hit `EPERM` renaming `query_engine-windows.dll.node` because an active `next dev` process locks it, and `next build` was not run over the active `.next` folder); rendering with a populated non-null `agency.logoUrl` image in the database (existing demo rows have `logoUrl: null`, so the building icon fallback rendered).
- **Owner input needed:** Approve adding a logo upload/URL field in `/portal/agency` (`updateAgencyProfile`) and `/admin/members/[id]` (`updateAgencyDetails`) if agencies/admins should upload member logos directly from the UI (currently `Agency.logoUrl` has no edit form).

## 5 Dec 2026 — Reduce repeated Prisma queries and navigation stalls
- **Task:** Stop redundant user/permission/settings/policy queries on every page load, cache public pages (`HomePage`, `AboutPage`, `ExecutiveCommitteePage`, `PublicPoliciesPage`, `ContactPage`, `PublicFooter`) with `unstable_cache` + tag revalidation, remove redundant DB query in `auth.ts` `jwt` callback, fix N+1 unread message counting, stop `<SessionProvider>` `/api/auth/session` polling and bulk `<Link>` prefetch bursts, and add route loading skeletons.
- **Files:** `src/auth.ts`, `src/lib/session.ts`, `src/app/layout.tsx`, `src/app/(public)/layout.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/about/page.tsx`, `src/app/(public)/executive-committee/page.tsx`, `src/app/(public)/policies/page.tsx`, `src/app/(public)/contact/page.tsx`, `src/lib/settings.ts`, `src/components/layout/public-footer.tsx`, `src/components/layout/public-header.tsx`, `src/components/layout/sidebar.tsx`, `src/components/ds/button.tsx`, `src/components/ds/cards.tsx`, `src/components/shared/data-table.tsx`, `src/components/shared/filter-bar.tsx`, `src/actions/settings.ts`, `src/actions/policies.ts`, `src/actions/content.ts`, `src/actions/executive.ts`, `src/actions/agency-admin.ts`, `src/actions/agency.ts`, `src/actions/disciplinary.ts`, `src/actions/members.ts`, `src/actions/renewal.ts`, `src/actions/messages.ts`, `src/app/(public)/members/page.tsx`, `src/app/(public)/members/[slug]/page.tsx`, `src/app/(public)/policies/[slug]/page.tsx`, `src/app/(public)/news/[slug]/page.tsx`, `src/app/(public)/loading.tsx`, `src/app/admin/loading.tsx`, `src/app/portal/loading.tsx`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome DevTools inspection (`/`, `/members`, `/executive-committee`: 0 console errors/404s/loops; `/members` 2 requests; `/executive-committee` 14 app requests due to first-visit Webpack Fast Refresh x2 + Tailwind CSS rebuild + 5 images).
- **Not verified in this pass:** `npm run build` (skipped to avoid overwriting the active `next dev` `.next` directory), authenticated `/admin` & `/portal` live Chrome check, and 360px/1280px visual check.

## 5 Dec 2026 — Suppress browser-extension hydration mismatch on body
- **Task:** Prevent Grammarly / extension-injected `<body>` attributes (`data-new-gr-c-s-check-loaded`, `data-gr-ext-installed`) from triggering Next.js hydration warnings.
- **Files:** `src/app/layout.tsx`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npx next build` and live Chrome reload after adding `suppressHydrationWarning` on `<body>`.

## 5 Dec 2026 — ProfileCard corner hairline fix + session QA summary
- **Task:** Fix dark curved subpixel hairline visible along the bottom rounded corners (`rounded-ds-photo`) of `ProfileCard` (on `/executive-committee` and `/`), alongside earlier 5-portrait committee sync, `/admin/executive` fix, `/apply` 4 MB combined payload validation, `/verify` seal restriction, and portal/admin mobile flex-shell fix.
- **Files:** `src/components/ds/profile-card.tsx`, `src/app/(public)/executive-committee/page.tsx`.
- **Fix detail:** Wrapped `fit="cover"` portraits in an `-z-10` container with vertical CSS alpha mask (`linear-gradient(to bottom, black 45%, transparent 80%)`) so dark blazer pixels fade out completely before reaching the bottom `rounded-ds-photo` corners (stopping Chrome's curved-clip subpixel bleed), and kept outer frame concentric (`rounded-ds-frame bg-background p-[7px]`).
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npx next build` and live browser screenshot after this CSS mask edit (to avoid overwriting the active dev `.next` directory).
- **Owner input needed:** Confirm real bank/mobile-money payment instructions in `/admin/settings`, secretariat phone, and compiled Rules & Regulations PDF.

## Open items as of 5 Dec 2026 (verify status before acting)
- Total upload size: request limit (4 MB) covers all files together; validate total.
- Full `/apply` submission with files and signature, on a local or test database.
- Visual check of portal and admin at 360px and 1280px.
- Verified seal must not show for suspended or not-good-standing agencies.
- Owner: real payment details, correct phone number, Rules and Regulations PDF.
- Live site still showed placeholder payment numbers when checked on 5 Dec.
