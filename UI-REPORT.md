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
- **Commit:** pending
