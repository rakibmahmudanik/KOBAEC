# KOBAEC redesign report

## Short summary (Banglish)
In progress — Steps 0–6 complete (Step 7 next).

## Step by step

### Step 0: Inspect and prepare (done)
- Ki korechi: Created `redesign` git branch from `main`, recorded baseline lint/typecheck/build metrics and existing UI components/routes, verified `clsx` and `tailwind-merge` are installed, installed the redesign kit components into `src/components/kit/` (without adding any extra kit documentation/script folders to the repo root), merged `src/app/globals.css` with the v2 design tokens, aligned `src/components/kit/status-badge.tsx` with all `prisma/schema.prisma` enums, and updated `cn()` in `src/components/kit/cn.ts` and `src/lib/utils.ts` for `tailwind-merge` v2 compatibility with custom typography tokens.
- Kon file (path: ki bodlechi):
  - `src/components/kit/*`: added presentational redesign kit components (`button`, `certificate`, `cn`, `confirm-dialog`, `data-table`, `field`, `format`, `home-sections`, `index`, `layout`, `notice`, `portal-shell`, `progress`, `site-footer`, `site-header`, `status-badge`, `verify-form`, `verify-result`).
  - `src/app/globals.css`: updated with v2 design tokens, `*-ink` status tokens, type scale, layout container widths, reduced motion, and A4 landscape print rules.
  - `src/lib/utils.ts`: updated `cn()` with `extendTailwindMerge` for custom type tokens.
  - `REPORT.md`: initialized redesign report.
- Browser e kothay dekhben (URL): Not applicable yet (foundation tokens and kit components only; page integration starts in Steps 2–7).
- Ki check korechi (command and result):
  - Baseline: `npm run lint` (0 errors/warnings), `npm run typecheck` (exit 0), `npx next build` (exit 0; shared First Load JS `102 kB`, middleware `86.7 kB`; `/` `106 kB`, `/verify` `123 kB`, `/apply` `144 kB`). No automated test suite (`test` script) exists in `package.json`.
  - Post-Step 0 checks: pending below.
- Ki verify korini: `prisma generate` hit Windows `EPERM` rename lock on `query_engine-windows.dll.node` inside the sandbox; runtime browser rendering not yet checked.
- Commit: `8c2785c`

### Step 1: Urgent fixes (partial — waiting on owner inputs)
- Ki korechi:
  - Upgraded `next` (`15.5.23` -> `15.5.29`), `eslint-config-next` (`15.5.29`), `react` / `react-dom` (`19.3.1`), and installed `sharp@0.35.6` (`>= 0.35.5`). Checked `nextjs.org/blog`: `15.5.29` is the latest 15.5.x security maintenance release (addresses cache disclosure `GHSA-mfr8-8qww-v76h` and prior RCE/cache advisories).
  - Removed placeholder bank/bKash instructions from `SETTING_DEFAULTS["membership.paymentInstructions"]`, exposed `membership.paymentInstructions` in Admin Settings (`/admin/settings` → Membership), added `isPaymentInstructionsConfigured()` so even previously seeded placeholder strings are treated as unset, hid payment instructions and blocked submission on `/apply` and `submitMembershipApplication()` when unset.
  - Updated `FileUploader` default `maxSize` (`4 MB`) and all upload form copy to match the real `serverActions.bodySizeLimit: "4mb"` in `next.config.ts` instead of claiming 10 MB.
  - Updated `PublicFooter` to load policy links dynamically from published public policies instead of hardcoding `/policies/code-of-conduct`.
  - Removed the unsupported `"100% Members bound by the Code of Conduct"` claim on `/about` and hid the active member figure below 10 members.
  - Searched the entire repo (`src/`, `prisma/`, `docs/`, `kobaec-backup-before-demo-wipe.json`) for `+82` phone numbers: none exist in code/defaults (`org.phone` defaults to placeholder `+880 000 000000`); if a `+82` phone number was entered in the live database `system_settings` row, logged below for owner confirmation.
- Kon file (path: ki bodlechi):
  - `package.json`, `package-lock.json`: upgraded `next` (`^15.5.29`), `eslint-config-next` (`^15.5.29`), `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `sharp` (`^0.35.6`).
  - `src/lib/settings.ts`: cleared placeholder `membership.paymentInstructions` default and added `isPaymentInstructionsConfigured()`.
  - `src/app/admin/settings/page.tsx`: exposed `membership.paymentInstructions` textarea under Membership settings.
  - `src/actions/applications.ts`: enforced server-side block in `submitMembershipApplication()` when payment instructions are unset or still placeholders.
  - `src/app/(public)/apply/page.tsx`, `src/app/(public)/apply/application-form.tsx`: `force-dynamic` fresh setting read, hide payment box & show secretariat notice & pause submission when unset, updated upload limit copy to 4 MB total.
  - `src/components/shared/file-uploader.tsx`, `src/app/admin/documents/document-manager.tsx`, `src/app/admin/finance/transaction-panel.tsx`, `src/app/admin/universities/[slug]/university-documents.tsx`, `src/app/portal/complaints/new/complaint-form.tsx`, `src/app/portal/discussions/new/new-discussion-form.tsx`, `src/components/shared/complaint-response-form.tsx`: aligned max size and copy with 4 MB Server Action limit.
  - `src/components/layout/public-footer.tsx`: dynamically load published public policies into the Standards column.
  - `src/app/(public)/about/page.tsx`: removed `"100%"` claim and hid active member counter when below 10.
- Browser e kothay dekhben (URL): `/apply`, `/about`, `/` (footer), `/admin/settings`
- Ki check korechi (command and result): `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0 with Next.js 15.5.29).
- Ki verify korini: Live DB `system_settings` values (local node DB check hit sandbox/memory error) and live browser form submission; secret rotation if old Next.js ran in production.
- Commit: `fe41720`

### Step 2: Foundation (done)
- Ki korechi:
  - Added `Inter` (`--font-inter`, weights 400/500/600, `swap`) and `Noto_Sans_Bengali` (`--font-bengali`, weights 400/500/600, `swap`, `preload: false`) via `next/font/google` in `src/app/layout.tsx` matching `src/app/globals.css`.
  - Added a keyboard-accessible skip link (`Skip to main content` -> `#main`) in `src/app/layout.tsx` and ensured `id="main"` is present on `<main>` across `(public)`, `(auth)`, `/portal`, `/admin`, `/account`, `/notifications`, `/not-found`, `/unauthorized`, and new `src/app/error.tsx`.
  - Replaced soft-background status text and badge/alert styles (`bg-emerald-50 text-emerald-700`, etc.) with semantic `-soft` / `-ink` token pairs (`bg-success-soft text-success-ink`, `bg-warning-soft text-warning-ink`, `bg-danger-soft text-danger-ink`, `bg-info-soft text-info-ink`) across `badge.tsx`, `misc.tsx`, `stats-card.tsx`, `complaint-detail.tsx`, `rsvp-form.tsx`, `verify-email`, `apply/submitted`, `compliance`, `accept-policy-card`, `admin/members/[id]`, `admin/finance`, and `unauthorized`.
  - Removed `animate-pulse` from `Skeleton` (`misc.tsx`) and `animate-spin` from `SubmitButton` (`confirmation-dialog.tsx`) per motion guidelines.
  - Added `lang="bn"` to Bengali text in `src/app/(public)/apply/application-form.tsx`.
- Kon file (path: ki bodlechi):
  - `src/app/layout.tsx`: added `Noto_Sans_Bengali` + `Inter` weights + skip link.
  - `src/app/(public)/layout.tsx`, `src/app/(auth)/layout.tsx`, `src/app/portal/layout.tsx`, `src/app/admin/layout.tsx`, `src/app/account/page.tsx`, `src/app/notifications/page.tsx`, `src/app/not-found.tsx`, `src/app/unauthorized/page.tsx`, `src/app/error.tsx`: added `id="main"` landmarks and root error boundary.
  - `src/components/ui/badge.tsx`, `src/components/ui/misc.tsx`, `src/components/shared/confirmation-dialog.tsx`, `src/components/shared/stats-card.tsx`, `src/components/shared/complaint-detail.tsx`, `src/app/portal/meetings/[id]/rsvp-form.tsx`, `src/app/portal/compliance/page.tsx`, `src/app/portal/policies/accept-policy-card.tsx`, `src/app/admin/members/[id]/page.tsx`, `src/app/admin/finance/page.tsx`, `src/app/(auth)/verify-email/page.tsx`, `src/app/(public)/apply/submitted/page.tsx`: semantic `-soft`/`-ink` tokens and removed pulsing/spinning classes.
  - `src/app/(public)/apply/application-form.tsx`: `lang="bn"` on Bangla rules title.
- Browser e kothay dekhben (URL): Any route (`/`, `/verify`, `/apply`, `/portal`, `/admin`, `/login`) in light & dark mode (including Tab key from top for skip link).
- Ki check korechi (command and result): `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0 with both `Inter` and `Noto_Sans_Bengali` compiled cleanly).
- Ki verify korini: Visual light/dark contrast inspection in a live browser (will run final pass in Step 8 or after server verification).
- Commit: `c489036`

### Step 3: Public shell, home, verify (done — browser width pass deferred to Step 8)
- Ki korechi:
  - Replaced `PublicHeader` with kit `SiteHeader` (64px sticky card header, 5 main links: Members, Policies, News, About, Contact, `Verify` primary CTA, `Member login` or `Dashboard` link, `<dialog>` mobile menu, persistent verification notice bar removed) and added `sizes="140px"` to `KobaecWordmark` so the logo never requests `w=3840`.
  - Updated `PublicFooter` to wrap kit `SiteFooter` (`bg-sidebar`), dynamically linking published public policies and hiding the Executive committee link when none are published.
  - Redesigned `/` (`src/app/(public)/page.tsx`) using `HomeHero`, `Accountability`, `JoinSteps` (with live fee from settings), hiding public counters below `features.minPublicMemberCounter` (default `10`, exposed in `/admin/settings`), hiding the members preview below 3 listed members, and hiding empty News/Policies columns.
  - Redesigned `/verify` (`src/app/(public)/verify/page.tsx`) keeping `force-dynamic`, `?id=` query param, and `lookupMember()`, adding `try/catch` system-error handling, trimming/uppercasing input, and mapping all states (`good`, `attention`, `expired`, `suspended`, `terminated`, `not-found`, `error`) to `VerifyResult` (with `Good standing` badge and Bangladesh time).
- Kon file (path: ki bodlechi):
  - `src/components/layout/brand.tsx`: added `sizes="140px"` on `KobaecWordmark`.
  - `src/components/kit/site-header.tsx`, `src/components/layout/public-header.tsx`: integrated `SiteHeader` with `authLink` support and backdrop close.
  - `src/components/layout/public-footer.tsx`: integrated `SiteFooter` with dynamic published policies and conditional committee link.
  - `src/lib/settings.ts`, `src/app/admin/settings/page.tsx`: added `features.minPublicMemberCounter` setting (default `10`).
  - `src/app/(public)/page.tsx`: redesigned homepage with kit sections and conditional visibility rules.
  - `src/components/kit/verify-result.tsx`, `src/app/(public)/verify/page.tsx`: mapped all 7 verification outcomes + good standing + expiry date message.
- Browser e kothay dekhben (URL): `/`, `/verify`, `/verify?id=KOBAEC-2026-001`
- Ki check korechi (command and result): `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0; `/` First Load JS `116 kB`, `/verify` dropped from `123 kB` to `116 kB`).
- Ki verify korini: Live browser rendering of all 7 `/verify` states at 360px and 1280px (scheduled in Step 8 verification pass).
- Commit: `7e7ef75`

### Step 4: Public directory, policies, news, about, committee, contact (done)
- Ki korechi:
  - Redesigned `/members` (`src/app/(public)/members/page.tsx`) with URL-driven search, city, and status filters, clean list rows (agency name, monospace KOBAEC ID, city, `StatusBadge`), and `PAGE_SIZE = 25` pagination; hides filter controls and shows `"No agencies are listed yet."` + Verify button when total listed agencies is zero, and `"No agencies match."` + `"Clear filters"` when filters return empty.
  - Redesigned `/members/[slug]` (`src/app/(public)/members/[slug]/page.tsx`) placing any suspension/termination/expiry `Notice` first, followed by `PageHeader`, `Facts` for membership & contact details, and public verification disclaimer.
  - Redesigned `/policies` and `/policies/[slug]` (`src/app/(public)/policies/page.tsx`, `src/app/(public)/policies/[slug]/page.tsx`, `src/components/shared/policy-content.tsx`): dated list rows, `max-w-reading` (`44rem`, noted vs `PAGES.md`'s `max-w-prose-doc` name) reading column with sticky desktop section outline (`extractPolicySections()` + `scroll-mt-24`), version switcher, `Facts`, PDF download link, `PrintButton`, and `DocumentReader`.
  - Redesigned `/news` and `/news/[slug]` (`src/app/(public)/news/page.tsx`, `src/app/(public)/news/[slug]/page.tsx`): dynamic category filter showing only categories that have published posts, dated list rows, and clean single-column article reader.
  - Redesigned `/about`, `/executive-committee`, and `/contact` (`src/app/(public)/about/page.tsx`, `src/app/(public)/executive-committee/page.tsx`, `src/app/(public)/contact/page.tsx`): plain prose + Mission/Vision, public counters hidden below `features.minPublicMemberCounter`, three-column line-split standards pillars, plain list membership requirements, conditional Executive committee link, clean committee member rows, and `Facts` contact list + two-column `We can` / `We cannot` disclosure on `/contact`.
- Kon file (path: ki bodlechi):
  - `src/app/(public)/members/page.tsx`, `src/app/(public)/members/[slug]/page.tsx`: public directory and agency detail pages using kit primitives.
  - `src/components/shared/policy-content.tsx`, `src/app/(public)/policies/page.tsx`, `src/app/(public)/policies/[slug]/page.tsx`: reading-width policy list/detail with section anchor navigation.
  - `src/app/(public)/news/page.tsx`, `src/app/(public)/news/[slug]/page.tsx`: news list and article detail with populated-category filtering.
  - `src/app/(public)/about/page.tsx`, `src/app/(public)/executive-committee/page.tsx`, `src/app/(public)/contact/page.tsx`: institutional about, committee, and contact scope pages.
- Browser e kothay dekhben (URL): `/members`, `/policies`, `/news`, `/about`, `/executive-committee`, `/contact`
- Ki check korechi (command and result): `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0; `/members` `120 kB`, `/policies/[slug]` `119 kB`, `/news` `120 kB`, `/about` & `/contact` & `/executive-committee` `116 kB` First Load JS).
- Ki verify korini: Live browser rendering and mobile/desktop inspection (scheduled in Step 8).
- Spec note: `docs/PAGES.md` mentions `max-w-prose-doc`, whereas `src/app/globals.css` defines `--container-reading: 44rem` (`max-w-reading`), so `max-w-reading` is used across policy and article readers.
- Commit: `61cd8ea`

### Step 5: Apply, status, auth, and account (done)
- Ki korechi:
  - Redesigned `/apply` (`src/app/(public)/apply/page.tsx` and `src/app/(public)/apply/application-form.tsx`) into a 6-step client flow (`Agency`, `Owner`, `Documents`, `Payment`, `Rules and signature`, `Review and submit`) using kit `Stepper` (`Step X of 6`), per-step Zod validation (`applicationAgencySchema`, `applicationOwnerSchema`, `applicationPaymentSchema` + client file/signature/payment-configured checks), dynamically loaded `SignaturePad` (`next/dynamic` with `ssr: false`), `sessionStorage` draft persistence strictly limited to non-sensitive text fields (never storing `ownerNid`, `ownerPassport`, `signature`, rules acceptance, declaration, or files), step-heading focus on step changes, and preserved file/canvas state when navigating Back.
  - Updated `/apply/submitted` (`src/app/(public)/apply/submitted/page.tsx` + `copy-reference-button.tsx`) with a clipboard `Copy reference` button, `2 to 4 weeks` review expectation, and prefilled `/apply/status?ref=...` link.
  - Updated `/apply/status` (`src/app/(public)/apply/status/page.tsx`) using `Container`, `PageHeader`, `Card`, `Field`, `StatusBadge`, `Notice`, and `Timeline`.
  - Updated `(auth)` (`src/app/(auth)/layout.tsx`, `login/page.tsx`, `login/login-form.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`, `verify-email/page.tsx`) to a single centered `max-w-form` column without marketing bullets, keeping numeric/one-time-code TOTP attributes and non-enumerating responses.
  - Updated `/account` (`src/app/account/page.tsx`) with `Container`, `PageHeader`, `Facts`, `StatusBadge`, and `EmptyState`.
- Kon file (path: ki bodlechi):
  - `src/app/(public)/apply/page.tsx`, `src/app/(public)/apply/application-form.tsx`: 6-step wizard, per-step validation, safe `sessionStorage` draft, dynamic `SignaturePad`, review summary.
  - `src/app/(public)/apply/submitted/page.tsx`, `src/app/(public)/apply/submitted/copy-reference-button.tsx`: copyable reference number and next-step guidance.
  - `src/app/(public)/apply/status/page.tsx`: kit-aligned status lookup and `Timeline`.
  - `src/app/(auth)/layout.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/login-form.tsx`, `src/app/(auth)/forgot-password/page.tsx`, `src/app/(auth)/reset-password/page.tsx`, `src/app/(auth)/verify-email/page.tsx`: single-column `max-w-form` auth experience.
  - `src/app/account/page.tsx`: account summary with kit primitives.
- Browser e kothay dekhben (URL): `/apply`, `/apply/submitted?ref=APP-2026-0001`, `/apply/status`, `/login`, `/forgot-password`, `/verify-email`, `/account`
- Ki check korechi (command and result): `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0; `/apply` `165 kB`, `/apply/status` `116 kB`, `/apply/submitted` `117 kB`, `/login` `140 kB`, `/verify-email` `116 kB` First Load JS).
- Ki verify korini: Live multi-step form submission + `SignaturePad` drawing + auth flow end-to-end in a browser (queued for Step 8 pass).
- Commit: `de9c6ce`

### Step 6: Member portal (done)
- Ki korechi:
  - Extended kit `PortalShell` (`src/components/kit/portal-shell.tsx`) with optional `header` and link count badge support (`240px` desktop sidebar, mobile Menu drawer, `<main id="main">`).
  - Reorganized `PORTAL_NAV` (`src/lib/navigation.ts`) into the 5 groups (`Agency`, `Membership`, `Standards`, `Community`, `Resources`) and added `toPortalShellGroups()`, preserving permission checks and live unread message / pending policy counts.
  - Updated `src/app/portal/layout.tsx` to wrap pages in `PortalShell` + `Topbar` and display persistent suspension/termination `Notice` banners on every portal page.
  - Redesigned `/portal` (`src/app/portal/page.tsx`) in strict `PAGES.md` order: (1) suspension/standing notice, (2) `"Needs your action"` list with direct links, (3) `StandingChecklist` with all 6 compliance checks and fix links, (4) membership term & certificate summary (`Facts` + links), and (5) latest notices.
  - Updated `/portal/compliance` (`src/app/portal/compliance/page.tsx`) with `StandingChecklist`, appeal deadline countdown, permitted grounds (`procedural unfairness`, `new evidence`, `disproportionate sanction`), `"Appealing does not suspend the sanction"`, and `AppealDialog`.
  - Updated `/portal/membership/certificate` (`src/app/portal/membership/certificate/page.tsx`) to use kit `Certificate` (A4 landscape print stylesheet, white canvas across themes, QR verify URI, `PrintButton`, generic office titles until owner supplies real signatory names).
  - Updated `/portal/membership/renew` (`src/app/portal/membership/renew/page.tsx`) to use `isPaymentInstructionsConfigured()` so placeholder accounts are never displayed.
  - Updated `ComplaintDetail` (`src/components/shared/complaint-detail.tsx`) with a vertical 9-state workflow `Timeline` (`SUBMITTED` -> `CLOSED`), confidentiality notice, and **removed** the Evidence card entirely for `OBSERVER` accounts so hidden evidence is never hinted at.
  - Updated `/portal/votes/[id]/ballot-form.tsx` with clear 2-step choose -> review & confirm UX emphasizing that ballots cannot be changed once submitted, and `/portal/staff/page.tsx` explaining why owner-only actions are unavailable to staff accounts.
- Kon file (path: ki bodlechi):
  - `src/components/kit/portal-shell.tsx`, `src/lib/navigation.ts`, `src/app/portal/layout.tsx`: `PortalShell` + 5-group portal nav + `Topbar` + persistent status notices.
  - `src/app/portal/page.tsx`, `src/app/portal/compliance/page.tsx`: ordered dashboard & compliance checklist with appeal rules.
  - `src/app/portal/membership/certificate/page.tsx`, `src/app/portal/membership/renew/page.tsx`: kit `Certificate` + safe payment instruction check.
  - `src/components/shared/complaint-detail.tsx`, `src/app/portal/votes/[id]/ballot-form.tsx`, `src/app/portal/staff/page.tsx`: 9-stage `Timeline`, `OBSERVER` zero-hint evidence rule, ballot confirmation, staff role explanation.
- Browser e kothay dekhben (URL): `/portal`, `/portal/compliance`, `/portal/membership/certificate`, `/portal/membership/renew`, `/portal/complaints/[id]`, `/portal/votes/[id]`, `/portal/staff`
- Ki check korechi (command and result): `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0; `/portal` `116 kB`, `/portal/membership/certificate` `125 kB`, `/portal/compliance` `141 kB` First Load JS).
- Ki verify korini: Authenticated member/staff runtime interaction and print-preview A4 layout check (scheduled in Step 8 pass).
- Commit: pending

## Owner ke ja dite hobe
| Item | Keno |
|---|---|
| Real Bank account details + bKash / Nagad merchant numbers (enter in `/admin/settings` → Membership) | `/apply` payment box and submission are paused until real accounts are saved in `membership.paymentInstructions` |
| Confirm official contact phone number (`org.phone` — any `+82` Korea number or `+880` Dhaka number in live DB settings) | `SETTING_DEFAULTS["org.phone"]` is currently placeholder `+880 000 000000`; please confirm what is in production `system_settings` |
| Rotate production secrets (`AUTH_SECRET`, `CRON_SECRET`, storage/email API keys) | Required if Next.js `15.5.23` (or earlier unpatched 15.x) was deployed in production |
| Certificate signatories (names and titles) | Needed for official membership certificate (`President` / `General Secretary` names) |

## Approval lagbe
- **Presigned direct uploads (for > 4 MB / multi-file uploads):** Changing from Server Action `FormData` file uploads (`4mb` body limit in `next.config.ts`) to short-lived presigned S3/R2 or Vercel Blob client uploads with server-side verification changes Server Action contracts, so needs your approval before implementation.

## Kivabe undo korben
- Switch back to `main`: `git checkout main` (or delete the branch with `git branch -D redesign` once checked out to `main`).
