# KOBAEC UI Consistency Report (`ui-kit` branch)

## Overview
- **Goal:** Apply `kobaec-ui` (`@/components/ds` + additive `src/styles/ui-kit.css` tokens + `src/lib/seo/*`) for visual polish and consistency **without changing website layout, section order, navigation, palette, fonts, copy, or routes**.
- **Branch:** `ui-kit` (branched cleanly from preserved core bugfix commit `2e8c145`).

## Step-by-Step Progress

### Step 0: Inventory & Baseline Screenshots
- **Files changed:** `tsconfig.json` (added `"kobaec-ui"` to `exclude`), `UI-REPORT.md`.
- **Where to inspect:** All 10 baseline public routes (`/`, `/members`, `/policies`, `/news`, `/about`, `/executive-committee`, `/verify`, `/apply`, `/contact`, `/login`) inspected at `1280x800` and `360x800` via headless Chromium on `http://localhost:3099`.
- **Existing UI inventory:**
  - `src/components/ui/`: `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `misc`, `table`, `tabs`.
  - `src/components/shared/`: `activity-timeline`, `archive-button`, `complaint-detail`, `complaint-response-form`, `confirmation-dialog`, `conversation-list`, `conversation-view`, `data-table`, `document-reader`, `empty-state`, `file-uploader`, `filter-bar`, `page-header`, `policy-content`, `print-button`, `signature-pad`, `staff-manager`, `stats-card`, `status-badge`, `university-card`, `vote-results`.
  - `src/components/layout/`: `brand`, `global-search`, `public-footer`, `public-header`, `sidebar`, `topbar`.
  - Missing SEO files on baseline: `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/opengraph-image.tsx`.
- **Baseline issues found (before UI kit):**
  - Mobile (`360px`) horizontal overflow on `/` (`scrollWidth: 431`, `+71px`) and `/apply` (`scrollWidth: 366`, `+6px`).
  - `/apply` inline document viewer requested `/policies/rules-and-regulations` returning `404`.
  - `/members` listed `Dhaka Korea Education Centre` (`SUSPENDED`) alongside a `"Good standing"` badge; `/` showed `5` published policies while `/about` showed `6`.
  - `/contact` showed placeholder phone `+880 000 000000`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0), baseline `1280px` & `360px` browser audit across 10 routes.
- **Commit:** `ae256f0`

### Step 1: Install `kobaec-ui` & Verify Dependencies
- **Files added/changed:**
  - `src/components/ds/*`: `badge.tsx`, `button.tsx`, `cards.tsx`, `cn.ts`, `file-upload.tsx`, `forms.tsx`, `icons.tsx`, `index.ts`, `page.tsx`, `profile-card.tsx`, `submit-button.tsx`.
  - `src/lib/seo/*`: `json-ld.tsx`, `metadata.ts`.
  - `src/styles/ui-kit.css`, `src/app/globals.css` (`@import "../styles/ui-kit.css";`).
- **Where to inspect:** Reusable components under `src/components/ds/` and additive tokens under `src/styles/ui-kit.css`.
- **Dependencies checked:** `clsx@^2.1.1`, `tailwind-merge@^2.6.0` present in `package.json`.
- **Checks run:** `npx next build` (exit 0), `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `4fb8861`

### Step 2: Urgent Fixes & Next.js Security Check
- **Pre-existing urgent fixes verified (from `2e8c145`):**
  - Placeholder payment text removed from `src/lib/settings.ts` (`isPaymentInstructionsConfigured()`), payment UI & submission paused in `/apply` + `submitMembershipApplication()`, and `membership.paymentInstructions` exposed in `/admin/settings`.
  - Upload limit aligned to `4 MB` across `FileUploader` and 6 form descriptions matching `next.config.ts` `bodySizeLimit: "4mb"`.
  - Footer policy links loaded dynamically from published public policies (`src/components/layout/public-footer.tsx`).
  - Next.js verified on patched release `15.5.29` (`package.json`), with `sharp@0.35.6`.
- **Additional urgent fixes applied:**
  - `src/app/(public)/about/page.tsx`: added `isPublic: true` to `prisma.policy.count()` so policy count (`5`) matches `/`.
  - `src/app/(public)/apply/page.tsx`, `src/app/(public)/apply/application-form.tsx`: avoided rendering `<DocumentReader src="/policies/rules-and-regulations">` (which 404ed), linking to `/policies` cleanly when no compiled PDF is uploaded; added `lang="bn"` and `min-w-0`.
  - `src/app/(public)/page.tsx`: added `min-w-0` on Verified members grid items to stop mobile overflow.
  - `src/app/(public)/members/page.tsx`: prevented showing `"Good standing"` badge on non-active/suspended agencies.
- **Where to inspect:** `/`, `/about`, `/members`, `/apply`, footer links.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `00fd623`

### Step 3: Buttons & Badges Standardization
- **Files changed:**
  - `src/components/ui/badge.tsx`: switched to `rounded-md`, `px-2 py-1`, semantic `bg-ds-*-soft` / `text-ds-*-ink` tokens (`success`, `warning`, `danger`, `info`, `neutral`).
  - `src/components/ui/button.tsx`: updated control radius (`rounded-ds-control`), `ds-btn` hover/press (`active:scale-[0.98]`), `36 / 44 / 48px` height scale (`sm`, `default`, `lg`), and `44px` mobile touch target on `icon`.
  - `src/components/ui/misc.tsx`: updated `Alert` to `rounded-ds-control` + `bg-ds-*-soft` / `text-ds-*-ink` tokens; removed `animate-pulse` from `Skeleton`.
  - `src/components/shared/confirmation-dialog.tsx`: removed looping `animate-spin` from `SubmitButton`.
  - `src/components/shared/stats-card.tsx`: replaced raw color classes with `bg-ds-*-soft` / `text-ds-*-ink`.
  - `src/app/(public)/page.tsx`: updated hero buttons to `ButtonLink` (`primary` white CTA, `secondary` bordered outline, `ghost` with animated `arrow` icon) keeping exact positions and layout.
  - `src/app/(public)/verify/page.tsx`, `src/app/(public)/apply/submitted/page.tsx`, `src/app/(auth)/verify-email/page.tsx`, `src/app/portal/meetings/[id]/rsvp-form.tsx`, `src/app/admin/members/[id]/page.tsx`: replaced raw semantic color classes with `ds-*-soft` / `ds-*-ink` tokens.
- **Where to inspect:** Hero buttons on `/`, badges on `/members` & `/news`, verification cards on `/verify`, alerts across portal & admin.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `0bf30cf`

### Step 4: Cards, Empty States, and Profile Cards
- **Files added/changed:**
  - `src/lib/public-media.ts`: `isPublicImageUrl()` helper allowing only local public assets or configured R2/S3 hosts while excluding `/api/files/` paths from public cards.
  - `src/components/ui/card.tsx`: aligned `Card` to `rounded-ds-card` (`14px`) and `shadow-ds-card`.
  - `src/components/shared/empty-state.tsx`: aligned `EmptyState` to `rounded-ds-card`, `bg-card`, `shadow-ds-card`.
  - `src/app/(public)/members/page.tsx`: separated `"No agencies are listed yet"` (`totalListed === 0`) from `"No member agencies match those filters"` (`totalListed > 0`) with a `"Clear filters"` `ButtonLink`.
  - `src/app/(public)/page.tsx`: applied `CardGrid` + `MemberCard` for Verified members, `CardGrid` + `ProfileCard` (`headingLevel="h3"`) for Executive committee, hid zero hero counters cleanly, and updated CTA links to `ButtonLink`.
  - `src/app/(public)/executive-committee/page.tsx`: upgraded committee grid to `CardGrid` + `ProfileCard` (`headingLevel="h2"`, verified seal, term stat, optional email/phone lines preserved below each card).
- **Where to inspect:** `/` (Verified members & Executive committee), `/members`, `/executive-committee`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `941b9bb`

### Step 5: Forms Consistency & Apply Upgrade
- **Files changed:**
  - `src/components/ui/input.tsx`: standardized `Input`, `Textarea`, `Select` to `h-12` (`48px`), `text-base` (`16px`), `rounded-ds-control` (`8px`), and `border-ds-line-strong` across public, auth, portal, and admin forms.
  - `src/components/ui/label.tsx`: updated `Field` helper text to `text-sm` and errors to `text-ds-danger-ink`.
  - `src/components/shared/filter-bar.tsx`: added unique `id` and `name={paramName}` to `SearchInput` and `FilterSelect`.
  - `src/components/shared/signature-pad.tsx`: aligned signature box border/radius with `rounded-ds-control` and `border-ds-line-strong`.
  - `src/components/ds/submit-button.tsx`: added optional `disabled` prop support while keeping `useFormStatus()` pending state.
  - `src/app/(public)/apply/application-form.tsx`: replaced custom wrappers with `@/components/ds` (`FormSection` steps 1–6, `Field`, `SelectField`, `TextareaField`, `CheckboxField`, `FileUpload` with `maxMb={4}`, `PaymentDetails`, `FormAlert`, `FormActions`, `SubmitButton`) preserving every field `name`, `action`, section order, copy, and `SignaturePad`, plus `autoComplete` attributes.
  - `src/app/(public)/verify/page.tsx`: updated search input height (`h-12`) and `text-ds-danger-ink` validation alert.
- **Where to inspect:** `/apply`, `/verify`, `/members` & `/news` filters, `/login`, `/portal/*`, `/admin/*`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `2f42242`

### Step 6: Metadata, Structured Data, Sitemap, Robots & OpenGraph
- **Files added/changed:**
  - `src/app/layout.tsx`: added `metadataBase: new URL(SITE.url)`.
  - `src/app/robots.ts`: disallows private/auth/status routes, allows public routes, points to `/sitemap.xml`.
  - `src/app/sitemap.ts`: dynamic sitemap listing public routes, conditional `/executive-committee`, publicly listed agencies, published public policies, and published announcements (`revalidate = 3600`).
  - `src/app/opengraph-image.tsx`: 1200x630 navy institutional OpenGraph social image.
  - `src/app/(public)/*`: applied `pageMetadata()` (canonicals, OG/Twitter tags, unique titles avoiding `"KOBAEC · KOBAEC"` repeat on `/about`), `organizationSchema` JSON-LD on `/`, `breadcrumbSchema` JSON-LD on detail pages, `articleSchema` JSON-LD on `/news/[slug]`, and `noIndex: true` on `/verify?id=...`.
  - `src/app/(auth)/layout.tsx`, `src/app/portal/layout.tsx`, `src/app/admin/layout.tsx`, `src/app/account/page.tsx`, `src/app/notifications/page.tsx`: added `robots: { index: false, follow: false }`.
- **Where to inspect:** `<title>`, `<link rel="canonical">`, `<meta name="robots">`, JSON-LD scripts, `/robots.txt`, `/sitemap.xml`, `/opengraph-image`.
- **Checks run:** `npx next build` (exit 0), `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `78d806f`

### Step 7: Final Polish, Layout Comparison & Multi-Check Verification
- **Files changed during Step 7 browser check fixes:**
  - `src/app/(public)/apply/application-form.tsx`: shortened paused submit label to `"Submission currently paused"` with `className="w-full sm:w-auto"` so `360px` mobile renders with `0px` horizontal overflow (fixing the final `+6px` clipping).
  - `src/app/(public)/members/page.tsx`: changed card row label from `"Good standing"` to `"Standing"` so suspended agencies read `Standing: Attention required` cleanly without contradiction.
- **Where to inspect:** `/`, `/members`, `/executive-committee`, `/apply`, `/verify?id=KOBAEC-2026-001`, `/news/founding-policies-adopted`, `/about`, `/contact`, `/login`.
- **Checks run (all after final edits):**
  - `npx next build` → `exit 0` (26 static/app entries compiled cleanly, shared JS `103 kB`).
  - `npm run lint` → `exit 0` (0 warnings, 0 errors).
  - `npm run typecheck` → `exit 0`.
  - **Live Chromium verification (`http://localhost:3099`):**
    - `/` at `1280px` & `360px`: HTTP `200`, `0` console/chunk errors, `0px` overflow (`1266/1266`, `360/360`), 3-tier hero buttons verified, `MemberCard` (4 agencies) & `ProfileCard` (4 committee members) verified, `Organization` JSON-LD verified, dark mode & keyboard Tab order verified.
    - `/apply` at `360px`: HTTP `200`, `0` console errors, `0px` overflow (`360/360`), button fits `328/328`.
    - `/members`: client-side hydration filter (`?q=zzzz`) verified, `"Clear filters"` verified, Suspended card reads `Standing | Attention required`.
    - `/verify`: live ID lookups (`KOBAEC-2026-001` verified & `KOBAEC-9999-999` not-verified) + `noindex, nofollow` verified.
    - `/news/founding-policies-adopted`: `BreadcrumbList` & `NewsArticle` JSON-LD verified.
    - `/robots.txt` (`200`), `/sitemap.xml` (`200`), `/opengraph-image` (`200`), `/about` (`"About us · KOBAEC"`, `5` policies) verified.
- **Commit:** merged into `main` (`6b72dcb`), followed by `/executive-committee` 5-card-per-row update below.

### Follow-up: `/executive-committee` 5-Card Row & Tactical Center Highlight
- **Files changed:**
  - `src/components/ds/profile-card.tsx`: added `compact?: boolean` (proportionally tighter spacing/type scale for 5-across desktop rows) and `focal?: boolean` (tactical centerpiece framing via subtle vertical offset `lg:-translate-y-2`, soft top radial ambient glow, crisp top `2px` brand hairline, `border-brand-600/40`, and `ring-2 ring-brand-500/20` — with zero extra badges or rank labels so all 5 members keep equal prominence and respect).
  - `src/app/(public)/executive-committee/page.tsx`: widened grid container to `max-w-7xl` with `grid-cols-1 ... lg:grid-cols-5 lg:items-start lg:gap-4`, applying `compact` and `focal={index % 5 === 2}` (slot 3 in each 5-card row).
- **Checks run (after final edits):**
  - `npm run lint` → `exit 0` (0 warnings, 0 errors).
  - `npx next build` → `exit 0`.
  - `npm run typecheck` → `exit 0`.
  - **Live Chromium verification (`http://localhost:3099`):**
    - `/executive-committee` at `1280x800`: HTTP `200`, `0` console/network errors, `0px` horizontal overflow (`1266 <= 1280`), 5-column desktop CSS grid verified (`227.67px`–`227.69px` × 5 tracks, `gap: 16px`), card index `2` displays tactile `translate: 0px -8px`, top hairline accent, and subtle halo ring with identical card content/badges as siblings.
    - `/executive-committee` at `360x800`: HTTP `200`, `0px` overflow (`360 <= 360`), clean 1-column stack without offset.
    - `/` at `1280x800`: HTTP `200`, `0px` overflow, homepage `ProfileCard` grid unaffected (`translate: none`, 4-column layout).

### Follow-up 2: Committee Portraits, Admin Add Fix, Apply Payload Limit, Portal/Admin Mobile & QA
- **Environment verification (non-secret):**
  - `.env` / `.env.local` verified to use local PostgreSQL (`postgresql://localhost/kobaec`), `STORAGE_DRIVER=local` (writing under `./storage/`), `EMAIL_DRIVER=console`, and `http://localhost` URLs — not production DB or remote production storage.
- **Files added/changed:**
  - `public/committee/*.webp` (`president.webp`, `vice-president.webp`, `general-secretary.webp`, `joint-secretary.webp`, `treasurer.webp`), `prisma/seed.ts`: Added the 5 uploaded portraits locally and aligned `EXECUTIVES` to 5 active positions (`PRESIDENT`, `VICE_PRESIDENT`, `GENERAL_SECRETARY`, `JOINT_SECRETARY`, `TREASURER`) synced in local Postgres.
  - `src/components/ds/profile-card.tsx`: Added soft neutral studio gradient behind `fit="cover"` portraits so alpha-cutout portraits integrate cleanly in light and dark themes.
  - `src/actions/executive.ts`, `src/app/admin/executive/page.tsx`, `src/app/admin/executive/committee-manager.tsx`: Fixed `/admin/executive` committee appointment/edit UX & error handling (every failure now returns a readable `message` so alerts/toasts show; `form` resets cleanly via `key`; `termStart` defaults to today when adding; `endState` effect no longer closes the add form; Prisma ops wrapped safely; default `personMode` switches to `"new"` when all officers already hold seats) and added optional portrait upload (`<= 2 MB`, saved under `/uploads/committee/`) and `photoUrl` input.
  - `src/components/ds/file-upload.tsx`, `src/components/shared/signature-pad.tsx`, `src/app/(public)/apply/application-form.tsx`, `src/actions/applications.ts`: Added combined 4.00 MB limit across ALL uploaded document inputs (`formData.getAll`, including `multiple` office photos) plus drawn signature payload, with a live size counter and clear client + server validation messages before any DB insert.
  - `src/app/(public)/verify/page.tsx`: Restricted verified green `ShieldCheck` / `"Verified member"` indicator strictly to `status === "ACTIVE" && standingStatus === "GOOD_STANDING"` (non-good-standing active agencies now render warning state + amber `ShieldAlert`, suspended/terminated render red `ShieldX` + suspension warning).
  - `src/app/admin/layout.tsx`, `src/app/portal/layout.tsx`, `src/components/ui/tabs.tsx`, `src/app/admin/page.tsx`: Changed shell flex container from `flex-row` to `flex-col lg:flex-row` (fixing mobile topbar squeezing `<main>` across all `/admin/*` and `/portal/*` pages at `360px`), fixed `TabsList` horizontal scrolling (`overflow-x-auto max-w-full`), and added `min-w-0` + `flex-wrap sm:flex-nowrap` on `/admin` dashboard cards.
- **Checks run & E2E verification (`http://localhost:3099`):**
  - **Code checks (after final edit to `src/app/admin/page.tsx`):** `npm run lint` (`exit 0`), `npx next build` (`exit 0`), `npm run typecheck` (`exit 0`).
  - **5-Portrait Committee (`/executive-committee` at `1280x800`):** 5 `<article>` cards in 1 row (`lg:grid-cols-5`), all 5 `/committee/*.webp` portraits loaded (`complete: true`, `naturalWidth > 0`), center card (`Shahriar Kabir`) lifted `-8px` with hairline accent, `0px` overflow.
  - **Verified Seal (`/verify`):** `KOBAEC-2026-005` (`SUSPENDED`) shows red `ShieldX` and restricted notice (no verified seal); `KOBAEC-2026-001` (`ACTIVE` + `GOOD_STANDING`) shows `"Verified member"`.
  - **Admin Committee Appoint (`/admin/executive`):** Tested `"A new person"` appointment (`QA Committee Officer`) — succeeded with toast & updated committee list. (Cleaned up temporary test row afterwards.)
  - **Apply Payload Limit & Full Submit + Approval (`/admin/settings` -> `/apply` -> `/admin/applications`):** Saved temporary `TEST ONLY` payment instruction; tested `4.49 MB` (`part1 + part2 + signature`) blocked client-side with explicit `"Combined size..."` error; submitted full test application (`APP-2026-0004`), verified fee payment (`VERIFIED`), and approved (`APPROVED` -> `KOBAEC-2026-006`). Cleaned up temporary QA records and restored `membership.paymentInstructions` to `""`.
  - **Responsive Audit (`1280x800` & `360x800`):** All 7 `/admin/*` & 8 `/portal/*` routes passed `1280px` (`0px` overflow) and mobile `360px` (`0px` overflow on all 8 `/portal/*` routes and `/admin/executive`, `/admin/applications`, `/admin/members`, `/admin/settings`, `/admin/finance`, `/admin/complaints`). A final `min-w-0` + `flex-wrap` fix was added to `/admin` dashboard (`src/app/admin/page.tsx`), verified via `lint` + `build` + `typecheck` (live Chrome spot-check of `/admin` timed out waiting on browser remote-debugging permission).
- **`git diff 2e8c145..6b72dcb` (`ui-kit` merge vs pre-UI-kit `main`) layout summary:**
  - `src/components/layout/*` (Header, Footer, Sidebar, Topbar): **0 layout changes**.
  - `src/app/layout.tsx`: added `metadataBase` only.
  - Public routes (`/`, `/members`, `/policies`, `/news`, `/about`, `/contact`, `/verify`, `/apply`): preserved section order, grid columns, palette, fonts, copy, and routes — upgraded buttons, badges, cards (`MemberCard` / `ProfileCard`), and `@/components/ds` form wrappers. Intentional layout updates happened only after `6b72dcb` via explicit user request (`/executive-committee` `lg:grid-cols-5` 5-card row) and mobile responsiveness fixes (`flex-col lg:flex-row` in admin/portal shells).

## Not Verified / Remaining Outside UI Scope
- **Post-fix Chrome spot-check of `/admin` dashboard (`360px`):** `src/app/admin/page.tsx` (`min-w-0` + `flex-wrap`) compiled cleanly via `lint`, `next build`, and `tsc --noEmit`; final live browser screenshot check of `/admin` at `360px` was blocked by Chrome remote debugging timeout (`context deadline exceeded`).
- **Preexisting dark-mode details left as baseline design:** Top verification strip uses light accent background; `public/kobaec-logo.png` has a baked-in white rectangular background.

## Owner Input Needed
| Item | Keno |
|---|---|
| Real bank account + bKash / Nagad merchant instructions in `/admin/settings` → Membership | Public application submission on `/apply` is paused until live payment details are saved (`membership.paymentInstructions`) |
| Confirm official secretariat phone (`org.phone`) | Currently placeholder `+880 000 000000` in defaults/DB |
| Submit sitemap in Google Search Console | Required once deployed to `https://www.kobaec.com/sitemap.xml` |
| Upload compiled KOBAEC Rules & Regulations PDF (`rules-and-regulations`) | Right now `/apply` shows a fallback link to `/policies` until the PDF is attached |

## How to Undo
- Revert the latest commit on `main`: `git revert HEAD`
- Or reset back to pre-UI-kit core bugfixes (`2e8c145`): `git reset --hard 2e8c145`
