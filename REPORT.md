# KOBAEC redesign report

## Short summary (Banglish)
In progress — Step 0 complete.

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
- Commit: pending

## Owner ke ja dite hobe
| Item | Keno |
|---|---|

## Approval lagbe

## Kivabe undo korben
- Switch back to `main`: `git checkout main` (or delete the branch with `git branch -D redesign` once checked out to `main`).
