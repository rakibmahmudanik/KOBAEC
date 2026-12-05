# Workflow and QA

## Every task
1. Restate the task; list files you expect to touch.
2. Read existing code and reuse patterns.
3. Branch; small commits; no unrelated refactors.
4. Verify.
5. Report.

## Checks
- [ ] `lint`, `typecheck`, `build` pass
- [ ] 360, 768, 1280px; no horizontal scroll
- [ ] Light and dark
- [ ] Keyboard only; focus visible
- [ ] Reduced motion; JavaScript off for public content
- [ ] Loading, empty, error, no-permission states
- [ ] Owner, staff, admin, observer access where relevant
- [ ] Metadata and noindex on new routes
- [ ] No console errors

## Test data
Local or test database only. Mark dummy payment values "TEST ONLY". Never seed production.

## Report format
Done / not done; files and why; URLs to check; commands and results; not verified; owner input; undo.
Explain to the owner in simple Banglish.
