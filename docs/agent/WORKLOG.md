# Worklog (newest first)
Format: date, task, files, checks run, not verified, owner input needed.

## 6 Dec 2026 — Rebalance card title sizes and font weights for Manrope
- **Task:** Adjust typography scale and optical weights for `Manrope` across public cards and navigation: step up `ValueCard` titles (`text-lg font-bold`) & body (`text-[0.9375rem]`), `AgencyCard` titles (`text-[1.1875rem] font-bold`) & metadata (`text-[0.8125rem] font-medium`), homepage `Latest news & notices` titles (`text-[1.0625rem] font-bold`), `Core policies` titles (`text-base font-bold`) & descriptions (`text-[0.8125rem]`), `ProfileCard` names (`font-bold`, `text-[1.1875rem]`/`text-2xl`), `ApplyStep` titles (`text-[0.9375rem] font-bold`), and header nav link weights (`font-medium` / `font-semibold`).
- **Files:** `src/app/(public)/page.tsx`, `src/components/ds/agency-card.tsx`, `src/components/ds/profile-card.tsx`, `src/components/layout/public-header.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint`, `npm run typecheck`.
- **Not verified in this pass:** `npm run build` (skipped to avoid colliding with any running `next dev`), live browser visual check at `360px` and `1280px`.

## 6 Dec 2026 — Switch sans-serif font from Inter to Manrope
- **Task:** Replace `Inter` with `Manrope` (Google Fonts variable sans-serif) via `next/font/google` on `--font-manrope` -> `--font-sans` across the app, paired with `Caladea` for display headlines.
- **Files:** `src/app/layout.tsx`, `src/app/globals.css`, `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint`, `npm run typecheck`.
- **Not verified in this pass:** `npm run build` (skipped to avoid colliding with any running `next dev`), live browser visual check at `360px` and `1280px`.

## 6 Dec 2026 — Upgrade Core policies card descriptions on homepage
- **Task:** Replace the repetitive 1-word category labels on the homepage `Core policies` cards with concise, human-centered institutional descriptions grounded in each published KOBAEC policy, and frame the `Scale` icon in a subtle `rounded-ds-control` icon box (`p-4 sm:p-5`) to balance the `Latest news & notices` column.
- **Files:** `src/app/(public)/page.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint`, `npm run typecheck`.
- **Not verified in this pass:** `npm run build` (skipped to avoid colliding with any running `next dev`), live browser visual check at `360px` and `1280px`.

## 6 Dec 2026 — Match AgencyCard image area to ProfileCard framed inset with white body
- **Task:** Keep `AgencyCard`'s outer white bezel (`rounded-ds-card border border-border bg-card p-1.5 shadow-ds-card`), apply the `rounded-ds-photo bg-muted` framed inset style specifically to the top logo showcase section, and keep the content body below clean white (`bg-card`).
- **Files:** `src/components/ds/agency-card.tsx`, `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint`, `npm run typecheck`.
- **Not verified in this pass:** `npm run build` (skipped to avoid colliding with any running `next dev`), live browser visual check at `360px` and `1280px`.

## 6 Dec 2026 — Increase public navbar height and proportional sizing
- **Task:** Increase `PublicHeader` main bar height from `h-16` (`64px`) to `h-[72px] sm:h-20` (`72px` mobile / `80px` desktop), add an optional `logoClassName` prop on `KobaecWordmark` (`h-12 sm:h-13` in header), bump header nav link vertical padding (`py-2`), action button height (`h-10`), and verification strip padding (`py-2`) for balanced proportions.
- **Files:** `src/components/layout/brand.tsx`, `src/components/layout/public-header.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint`, `npm run typecheck`.
- **Not verified in this pass:** `npm run build` (skipped to avoid colliding with any running `next dev`), live browser visual check at `360px` and `1280px`.

## 6 Dec 2026 — Dial back AOS to restrained, executive motion
- **Task:** Reduce animation density across public pages for a calm, professional tone: shorten AOS duration to `420ms` with minimal `10–12px` / `scale(0.985)` travel; remove animations from section headings, CTA buttons, individual news/policy rows, and apply steps; keep purposeful stagger only on primary card grids (stats `zoom-in`, value/member/committee cards `fade-up`), calm opposing `fade-right`/`fade-left` on the 2-column News & Policies block, and single `fade` on Membership CTA and `/policies` & `/news` lists.
- **Files:** `src/components/motion/aos-init.tsx`, `src/styles/motion.css`, `src/app/(public)/page.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/policies/page.tsx`, `src/app/(public)/news/page.tsx`, `docs/agent/04-MOTION.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser scroll re-check after dialing back animation count.

## 6 Dec 2026 — Enlarge OfficialSeal text & stars and add staggered entrance delay
- **Task:** Increase `OfficialSeal` circular text size (`18px` serif top arc, `14.5px` bottom arc) and 3-star cluster size (`6.4px` center / `4.4px` flank stars at `±11.5°`); add a `0.35s` initial delay and staged timing (`0.35s -> 0.65s -> 0.85s -> 1.05s`) so the draw + rotate entrance animation is clearly visible on page load.
- **Files:** `src/components/shared/official-seal.tsx`, `src/styles/motion.css`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser reload.

## 6 Dec 2026 — Enlarge OfficialSeal, center circular text, 3-star clusters, serif top text & custom draw/rotate entrance
- **Task:** Enlarge `OfficialSeal` (`size-72 sm:size-80 lg:size-96`) and center logo medallion; mathematically center both `KOBAEC OFFICIAL` (in `Caladea` serif) and `MEMBER NO` at midline radius `r = 86` (`dominantBaseline="central"`) between outer (`104`) and inner (`68`) rings; replace single dots/stars with 3-star clusters on left & right; add custom smooth SVG draw + circular text rotate-in + logo settle entrance animation (`kb-seal-draw`, `kb-seal-ring-draw`, `kb-seal-text-in`, `kb-seal-logo-in`, reduced-motion safe).
- **Files:** `src/components/shared/official-seal.tsx`, `src/styles/motion.css`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser reload.

## 6 Dec 2026 — Enlarge section titles and restrict Caladea serif to display headlines only
- **Task:** Scale up `SectionHeading` (`text-3xl sm:text-4xl lg:text-[2.625rem]`) and homepage major section headings (`Latest news & notices`, `Core policies`, `Apply for KOBAEC membership`); restrict `Caladea` serif to large display headlines (`h1` + explicit `font-serif` on section headings) so all cards and inner UI elements remain crisp `Inter` sans-serif.
- **Files:** `src/app/globals.css`, `src/components/shared/page-header.tsx`, `src/app/(public)/page.tsx`, `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser reload.

## 6 Dec 2026 — Dark full-width Stats section band with light Stats card
- **Task:** Switch the homepage Stats `<section>` background to full-width dark navy (`bg-brand-900`) while restoring the inner Stats card to the previous crisp light corporate style (`bg-card`, `border-border` dividers, `text-primary` icon boxes, `text-foreground` tabular numerals).
- **Files:** `src/app/(public)/page.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser reload.

## 6 Dec 2026 — Polish Light Hero and OfficialSeal (remove badge/dashed ring/logo shadow, white seal bg, stars)
- **Task:** Remove top eyebrow badge from homepage Hero; make `OfficialSeal` outer scalloped shape solid white (`fill-card`), remove dashed inner ring, remove drop shadow on center logo medallion, and replace side separator dots with 5-point stars.
- **Files:** `src/app/(public)/page.tsx`, `src/components/shared/official-seal.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser reload after this tweak.

## 6 Dec 2026 — Redesign Light Hero with rotating OfficialSeal and Dark Stats card
- **Task:** Redesign homepage Hero to a crisp light corporate surface (`bg-card` + subtle dot grid) in a 2-column layout with a new `OfficialSeal` component on the right (slowly rotating 8-lobed scalloped outer SVG, static inner ring with `KOBAEC OFFICIAL` top arc & `MEMBER NO · 05` bottom arc text, centered original `/kobaec-logo.png`, reduced-motion safe); switch the separate Stats section card below the Hero to dark navy (`bg-brand-900 text-white` with `border-white/15` dividers).
- **Files:** `src/components/shared/official-seal.tsx`, `src/styles/motion.css`, `src/app/(public)/page.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome DevTools inspection on `/` at `1280x800` and `360x800` (Light Hero, rotating `OfficialSeal`, dark Stats card dividers, 0 console errors, 0 failed requests, 0 overflow).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), dark mode toggle check on the redesigned Hero.

## 6 Dec 2026 — Switch heading serif font to Caladea (paired with Inter)
- **Task:** Replace `Source_Serif_4` with owner-selected `Caladea` (`400`/`700`, normal & italic) via `next/font/google` on `--font-serif-heading`, applied to all headlines and titles (`h1`–`h4`) while keeping `Inter` on body copy, stats numerals, and UI controls.
- **Files:** `src/app/layout.tsx`, `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running).

## 6 Dec 2026 — Set institutional Serif/Sans-Serif typography (Source Serif 4 + Inter)
- **Task:** Load `Source_Serif_4` (`next/font/google`, weights 500/600/700) alongside `Inter`, expose `--font-serif` in `@theme`, and apply `--font-serif` to all headlines/titles (`h1`–`h4`) globally in `globals.css` while keeping body text and UI controls in `Inter`.
- **Files:** `src/app/layout.tsx`, `src/app/globals.css`, `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running).

## 6 Dec 2026 — Show 5 Executive Committee cards on homepage without Profile button
- **Task:** Increase homepage Executive Committee query from 4 to 5 cards in a 5-column desktop grid (`lg:grid-cols-5`, matching `/executive-committee`), pass `compact` to `ProfileCard`, remove the per-card `Profile` button, and omit the empty footer row in `ProfileCard` when neither `stats` nor `action` is provided.
- **Files:** `src/app/(public)/page.tsx`, `src/components/ds/profile-card.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running).

## 6 Dec 2026 — Fix Stats divider border, refine icon/number scale, and add Hero entrance animation
- **Task:** Replace subpixel `gap-px bg-border` on the homepage Stats grid with explicit CSS `border-r` / `border-b` dividers so the first vertical divider never disappears at fractional widths; refine `AssociationStat` icon (`size-11` / `size-5`) slightly smaller and numeral (`text-5xl sm:text-6xl`) larger; add smooth CSS staggered entrance (`m-stagger`, `550ms`, `90ms` step) on the Hero content per owner request.
- **Files:** `src/app/(public)/page.tsx`, `src/styles/motion.css`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running).

## 6 Dec 2026 — Fix AOS snap bug (50ms CSS increments) & keep animations restrained
- **Task:** Fix AOS snapping without animating (caused by `duration: 420` and non-50ms delays like `60/65/75/80` not matching `aos/dist/aos.css` selectors, which only exist in 50ms steps); import `aos/dist/aos.css` in `globals.css` before `motion.css`; set `duration: 600`, `easing: "ease-out-quart"`, `throttleDelay: 30`, and strict `100ms` stagger multiples (`0, 100, 200, 300`) across restrained card grids and content columns only (18 elements on `/`).
- **Files:** `src/app/globals.css`, `src/components/motion/aos-init.tsx`, `src/styles/motion.css`, `src/app/(public)/page.tsx`, `src/app/(public)/members/page.tsx`, `docs/agent/04-MOTION.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome DevTools computed-style check on `/` at `1280x800` (`18/18` elements verified with `transitionDuration: "0.6s"`, `transitionProperty: "opacity, transform"`, real `0s/0.1s/0.2s/0.3s` stagger delays, 0 console errors, 0 overflow).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), `360px` re-check after the `duration: 600` tweak.

## 6 Dec 2026 — Varied section-based AOS choreography & per-card stagger
- **Task:** Replace uniform `fade-up` with distinct, section-tailored corporate AOS transitions (`zoom-in` on stats, `fade-down` + staggered `fade-up` on value cards, `fade-right` + row-staggered `zoom-in-up` on member cards, opposing `fade-right`/`fade-left` + staggered items on news & policies, `fade` + staggered `fade-up` on committee cards, split `fade-right`/`fade-left` + staggered steps on membership CTA), plus per-card stagger on `/members`, `/policies`, and `/news`. Tuned subtle travel distances (`14–18px`, `scale(0.97)`) and mobile vertical fallback in `src/styles/motion.css`.
- **Files:** `src/styles/motion.css`, `src/app/(public)/page.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/policies/page.tsx`, `src/app/(public)/news/page.tsx`, `docs/agent/04-MOTION.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live Chrome check on `/policies` and `/news`.

## 6 Dec 2026 — Enlarge homepage stats (Icon -> Number -> Text) and add AOS scroll transitions
- **Task:** Enlarge the separate homepage Stats section with spacious vertical padding and `Icon -> Number -> Text` vertical layout per cell; install `aos` and `@types/aos` (owner-requested) and mount `<AosInit />` inside public pages with calm corporate `fade-up` transitions (`550ms`, `16px` travel, `once: true`, reduced-motion safe, no Hero/`h1` animation); fix `AgencyCard` verified-seal orphan line wrap.
- **Files:** `package.json`, `package-lock.json`, `src/components/motion/aos-init.tsx`, `src/styles/motion.css`, `src/app/(public)/page.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/policies/page.tsx`, `src/app/(public)/news/page.tsx`, `src/components/ds/agency-card.tsx`, `docs/agent/04-MOTION.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome DevTools inspection on `/` at `1280x800` and `360x800` (enlarged stats `Icon -> Number -> Text` verified, AOS `15/15` elements animate cleanly, verified-seal wrap fixed, 0 console errors, 0 failed requests, 0 overflow).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser check on `/members`, `/policies`, and `/news` after adding `<AosInit />`.

## 6 Dec 2026 — Corporate boxy UI redesign, separate homepage stats band, and new AgencyCard
- **Task:** Separate the 4 association stats from the dark hero into a dedicated corporate stats band directly below the hero on `/`; shift design tokens (`ui-kit.css`, `globals.css`) to a serious boxy corporate style (`4px` control/badge/photo radius, `6px` card radius, minimal hairline shadows); redesign `AgencyCard` with a top logo showcase banner, horizontal divider, title + status badge, city, horizontal ID/standing row, and full-width primary button; align common UI/DS/shared elements (`Badge`, `Button`, `ProfileCard`, `FilterBar`, `EmptyState`, `Pagination`, `StatsCard`, `Table`, `Dialog`, `DropdownMenu`) and public pages (`/`, `/members`, `/members/[slug]`, `/verify`, `/news`, `/policies`) for consistency.
- **Files:** `src/app/globals.css`, `src/styles/ui-kit.css`, `src/components/ds/agency-card.tsx`, `src/components/ds/badge.tsx`, `src/components/ds/button.tsx`, `src/components/ds/profile-card.tsx`, `src/components/ui/badge.tsx`, `src/components/ui/table.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/dropdown-menu.tsx`, `src/components/ui/misc.tsx`, `src/components/shared/filter-bar.tsx`, `src/components/shared/empty-state.tsx`, `src/components/shared/data-table.tsx`, `src/components/shared/stats-card.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/members/page.tsx`, `src/app/(public)/members/[slug]/page.tsx`, `src/app/(public)/verify/page.tsx`, `src/app/(public)/news/page.tsx`, `src/app/(public)/policies/page.tsx`, `docs/agent/03-UI-CONSISTENCY.md`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), live Chrome DevTools inspection of `/` and `/members` at `1280x800` and `360x800` plus dark mode on `/` (0 console errors, 0 failed network requests, 0 horizontal overflow).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser check on `/members/[slug]`, `/verify`, `/news`, `/policies`, `/portal/*`, and `/admin/*`.

## 6 Dec 2026 — Performance optimization pass (public caches, standing select, dynamic SignaturePad, opt-in SQL logs)
- **Task:** Make Prisma dev `query` logging opt-in (`PRISMA_LOG_QUERIES=1`), cache default `/members`, `/members/[slug]`, `/news`, `/news/[slug]`, and `/policies/[slug]` reads via `unstable_cache` + tag revalidation, parallelize and minimize `evaluateStanding` selects, dynamically import `SignaturePad` on `/apply`, and disable hover prefetch on homepage news/policy cards.
- **Files:** `src/lib/prisma.ts`, `src/app/(public)/members/page.tsx`, `src/app/(public)/members/[slug]/page.tsx`, `src/app/(public)/news/page.tsx`, `src/app/(public)/news/[slug]/page.tsx`, `src/app/(public)/policies/[slug]/page.tsx`, `src/lib/seo/json-ld.tsx`, `src/lib/good-standing.ts`, `src/app/(public)/apply/application-form.tsx`, `src/app/(public)/page.tsx`, `docs/agent/WORKLOG.md`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Not verified in this pass:** `npm run build` (skipped while `next dev` is running), live browser reload/network check at 360px and 1280px.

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
