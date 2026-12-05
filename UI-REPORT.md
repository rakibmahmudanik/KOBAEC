# KOBAEC UI Consistency Report (`ui-kit` branch)

## Overview
- Goal: Apply `kobaec-ui` (`@/components/ds` + additive `ui-kit.css` tokens + `src/lib/seo/*`) cleanly **without changing website layout, section order, palette, fonts, copy, or routes**.
- Branch: `ui-kit` (branched from preserved bugfix commit `2e8c145`).

## Step-by-Step Progress

### Step 0: Inventory & Baseline Screenshots
- **Files changed:** `tsconfig.json` (added `"kobaec-ui"` to `exclude`), `UI-REPORT.md`.
- **Where to inspect:** All 10 baseline public routes (`/` `/members`, `/policies`, `/news`, `/about`, `/executive-committee`, `/verify`, `/apply`, `/contact`, `/login`) inspected at `1280x800` and `360x800` via headless Chromium on `http://localhost:3099`.
- **Existing UI inventory:**
  - `src/components/ui/`: `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `misc`, `table`, `tabs`.
  - `src/components/shared/`: `activity-timeline`, `archive-button`, `complaint-detail`, `complaint-response-form`, `confirmation-dialog`, `conversation-list`, `conversation-view`, `data-table`, `document-reader`, `empty-state`, `file-uploader`, `filter-bar`, `page-header`, `policy-content`, `print-button`, `signature-pad`, `staff-manager`, `stats-card`, `status-badge`, `university-card`, `vote-results`.
  - `src/components/layout/`: `brand`, `global-search`, `public-footer`, `public-header`, `sidebar`, `topbar`.
  - SEO files missing on baseline: `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/opengraph-image.tsx`.
- **Baseline observations (before UI kit):**
  - Mobile (`360px`) horizontal overflow on `/` (`scrollWidth: 431`, Verified member agency cards) and `/apply` (`scrollWidth: 366`).
  - `/apply` inline document viewer fetched `/policies/rules-and-regulations` returning `404` because that policy slug is not published yet.
  - `/members` listed `Dhaka Korea Education Centre` with both `"Good standing"` and `"Suspended"` badges visible simultaneously; `/` showed `5` published policies while `/about` showed `6`.
  - `/contact` showed placeholder phone `+880 000 000000`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0), `npx next build` (exit 0), baseline `1280px` & `360px` browser audit across 10 routes (`0` console errors, `2` mobile overflow routes noted above).
- **Not verified yet:** Authenticated `/portal` and `/admin` screenshots.
- **Commit:** `ae256f0`

### Step 1: Install `kobaec-ui` & Verify Dependencies
- **Files added/changed:**
  - `src/components/ds/*`: `badge.tsx`, `button.tsx`, `cards.tsx`, `cn.ts`, `file-upload.tsx`, `forms.tsx`, `icons.tsx`, `index.ts`, `page.tsx`, `profile-card.tsx`, `submit-button.tsx`.
  - `src/lib/seo/*`: `json-ld.tsx`, `metadata.ts`.
  - `src/styles/ui-kit.css`, `src/app/globals.css` (`@import "../styles/ui-kit.css";`).
- **Where to inspect:** Reusable components installed under `src/components/ds/` and tokens under `src/styles/ui-kit.css`; existing layout unchanged.
- **Dependencies checked:** `clsx@^2.1.1`, `tailwind-merge@^2.6.0` present in `package.json`.
- **Checks run:** `npx next build` (exit 0), `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `ae256f0`

### Step 1: Install `kobaec-ui` & Verify Dependencies
- **Files added/changed:**
  - `src/components/ds/*`: `badge.tsx`, `button.tsx`, `cards.tsx`, `cn.ts`, `file-upload.tsx`, `forms.tsx`, `icons.tsx`, `index.ts`, `page.tsx`, `profile-card.tsx`, `submit-button.tsx`.
  - `src/lib/seo/*`: `json-ld.tsx`, `metadata.ts`.
  - `src/styles/ui-kit.css`, `src/app/globals.css` (`@import "../styles/ui-kit.css";`).
- **Where to inspect:** Reusable components installed under `src/components/ds/` and tokens under `src/styles/ui-kit.css`; existing layout unchanged.
- **Dependencies checked:** `clsx@^2.1.1`, `tailwind-merge@^2.6.0` present in `package.json`.
- **Checks run:** `npx next build` (exit 0), `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `4fb8861`

### Step 2: Urgent Fixes & Next.js Security Check
- **Verified pre-existing urgent items (kept from baseline commit `2e8c145`):**
  - Placeholder payment text removed from `src/lib/settings.ts` (`isPaymentInstructionsConfigured()`), payment UI + submission blocked in `/apply` and `submitMembershipApplication()`, and `membership.paymentInstructions` exposed in `/admin/settings`. *(Owner action still needed to save live Bank/bKash details in `/admin/settings` and confirm `+880 000 000000` placeholder contact number.)*
  - Upload limit aligned to `4 MB` (`FileUploader` + 6 form descriptions matching `next.config.ts` `bodySizeLimit: "4mb"`).
  - Footer policy links loaded dynamically from published public policies (`src/components/layout/public-footer.tsx`).
  - Next.js verified on `15.5.29` (`package.json`), with `sharp@0.35.6`.
- **Additional urgent baseline fixes applied in Step 2 (no layout changes):**
  - `src/app/(public)/about/page.tsx`: added `isPublic: true` to `prisma.policy.count()` so policy count matches the `5` published public policies on `/` instead of `6`.
  - `src/app/(public)/apply/page.tsx`, `src/app/(public)/apply/application-form.tsx`: avoided rendering `<DocumentReader src="/policies/rules-and-regulations">` (which returned `404` when `pdfFileKey` was null), linking to `/policies` cleanly until the PDF is uploaded, added `lang="bn"` and `min-w-0` on the form.
  - `src/app/(public)/page.tsx`: added `min-w-0` on Verified members grid `<Link>` items to eliminate the `+71px` mobile horizontal overflow at `360px` without changing desktop layout.
  - `src/app/(public)/members/page.tsx`: prevented contradictory `"Good standing"` label on non-active/suspended directory cards.
- **Where to inspect:** `/`, `/about`, `/members`, `/apply`, footer on public pages.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `00fd623`

### Step 3: Buttons & Badges Standardization
- **Files changed:**
  - `src/components/ui/badge.tsx`: switched to `rounded-md`, `px-2 py-1`, semantic `bg-ds-*-soft` / `text-ds-*-ink` tokens (`success`, `warning`, `danger`, `info`, `neutral`).
  - `src/components/ui/button.tsx`: updated control radius (`rounded-ds-control`), `ds-btn` hover/press (`active:scale-[0.98]`), 36 / 44 / 48px height scale (`sm`, `default`, `lg`), and 44px mobile touch target on `icon`.
  - `src/components/ui/misc.tsx`: updated `Alert` to `rounded-ds-control` + `bg-ds-*-soft` / `text-ds-*-ink` tokens; removed `animate-pulse` from `Skeleton`.
  - `src/components/shared/confirmation-dialog.tsx`: removed looping `animate-spin` from `SubmitButton`.
  - `src/components/shared/stats-card.tsx`: replaced raw color classes with `bg-ds-*-soft` / `text-ds-*-ink`.
  - `src/app/(public)/page.tsx`: updated hero buttons to `ButtonLink` (`primary` white CTA, `secondary` bordered outline, `ghost` with animated `arrow` icon) keeping exact layout and positions.
  - `src/app/(public)/verify/page.tsx`, `src/app/(public)/apply/submitted/page.tsx`, `src/app/(auth)/verify-email/page.tsx`, `src/app/portal/meetings/[id]/rsvp-form.tsx`, `src/app/admin/members/[id]/page.tsx`: replaced raw semantic color classes with `ds-*-soft` / `ds-*-ink` tokens.
- **Where to inspect:** Hero buttons on `/`, badges across `/members`, `/news`, `/verify`, alerts across `/apply`, `/portal/meetings/[id]`, `/admin/members/[id]`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `0bf30cf`

### Step 4: Cards, Empty States, and Profile Cards
- **Files added/changed:**
  - `src/lib/public-media.ts`: `isPublicImageUrl()` helper allowing only local public assets or configured R2/S3 `remotePatterns` hosts while excluding `/api/files/` paths from public cards.
  - `src/components/ui/card.tsx`: aligned `Card` to `rounded-ds-card` (14px) and `shadow-ds-card`.
  - `src/components/shared/empty-state.tsx`: aligned `EmptyState` to `rounded-ds-card`, `bg-card`, `shadow-ds-card`.
  - `src/app/(public)/members/page.tsx`: separated `"No agencies are listed yet"` (`totalListed === 0`) from `"No member agencies match those filters"` (`totalListed > 0`) with a `"Clear filters"` `ButtonLink`.
  - `src/app/(public)/page.tsx`: applied `CardGrid` + `MemberCard` for Verified members on `/`, `CardGrid` + `ProfileCard` (`headingLevel="h3"`) for Executive committee on `/`, hid zero hero counters cleanly, and updated CTA links to `ButtonLink`.
  - `src/app/(public)/executive-committee/page.tsx`: upgraded executive committee grid to `CardGrid` + `ProfileCard` (`headingLevel="h2"`, verified seal, term stat, optional contact lines preserved cleanly below each card).
- **Where to inspect:** `/` (Hero, Verified members, Executive committee, Apply CTA), `/members` (empty vs filtered), `/executive-committee`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** `941b9bb`

### Step 5: Forms Consistency & Apply Upgrade
- **Files changed:**
  - `src/components/ui/input.tsx`: standardized `Input`, `Textarea`, `Select` to `h-12` (`48px`), `text-base` (`16px`), `rounded-ds-control` (`8px`), and `border-ds-line-strong` across public, auth, portal, and admin forms.
  - `src/components/ui/label.tsx`: updated `Field` helper text to `text-sm` and errors to `text-ds-danger-ink`.
  - `src/components/shared/filter-bar.tsx`: added unique `id` and `name={paramName}` to `SearchInput` and `FilterSelect` to resolve browser accessibility/autocomplete warnings.
  - `src/components/shared/signature-pad.tsx`: aligned signature box border/radius with `rounded-ds-control` and `border-ds-line-strong`.
  - `src/components/ds/submit-button.tsx`: added optional `disabled` prop support while keeping `useFormStatus()` pending state.
  - `src/app/(public)/apply/application-form.tsx`: replaced custom wrappers with `@/components/ds` (`FormSection` steps 1–6, `Field`, `SelectField`, `TextareaField`, `CheckboxField`, `FileUpload` with `maxMb={4}`, `PaymentDetails`, `FormAlert`, `FormActions`, `SubmitButton`) keeping all field `name`s, `action`, section order, copy, and `SignaturePad` unchanged, and added `autoComplete` attributes.
  - `src/app/(public)/verify/page.tsx`: updated search input height (`h-12`) and `text-ds-danger-ink` validation alert.
- **Where to inspect:** `/apply`, `/verify`, `/members` & `/news` filters, `/login`, `/portal/*`, `/admin/*`.
- **Checks run:** `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Note on form submission:** Full `/apply` submission remains paused server-side (`submitMembershipApplication()`) until real bank/mobile-money accounts are entered in `/admin/settings`.
- **Commit:** `2f42242`

### Step 6: Metadata, Structured Data, Sitemap, Robots & OpenGraph
- **Files added/changed:**
  - `src/app/layout.tsx`: added `metadataBase: new URL(SITE.url)`.
  - `src/app/robots.ts`: allows public pages, disallows `/admin`, `/portal`, `/account`, `/notifications`, `/api/`, auth/reset/verify/apply-status routes, points to `/sitemap.xml`.
  - `src/app/sitemap.ts`: dynamic sitemap listing core public routes, conditional `/executive-committee`, publicly listed agencies, published public policies, and published announcements (`revalidate = 3600`).
  - `src/app/opengraph-image.tsx`: 1200x630 navy institutional OpenGraph social image.
  - `src/app/(public)/*`: applied `pageMetadata()` (canonicals, OG/Twitter tags, unique titles without repeating `"KOBAEC · KOBAEC"` on `/about`), `organizationSchema` JSON-LD on `/`, `breadcrumbSchema` JSON-LD on `/members/[slug]`, `/policies/[slug]`, `/news/[slug]`, `articleSchema` JSON-LD on `/news/[slug]`, and `noIndex: true` on `/verify?id=...` query results.
  - `src/app/(auth)/layout.tsx`, `src/app/portal/layout.tsx`, `src/app/admin/layout.tsx`, `src/app/account/page.tsx`, `src/app/notifications/page.tsx`: added `robots: { index: false, follow: false }`.
- **Where to inspect:** View page source `<title>`, `<link rel="canonical">`, `<meta name="robots">`, `<script type="application/ld+json">`, plus `/robots.txt`, `/sitemap.xml`, and `/opengraph-image`.
- **Checks run:** `npx next build` (exit 0; `/robots.txt`, `/sitemap.xml`, `/opengraph-image` generated), `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- **Commit:** pending
