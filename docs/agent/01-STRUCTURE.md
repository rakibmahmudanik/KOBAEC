# Structure

```
src/
  app/(public) (auth) portal admin api   routes only: fetch, authorize, compose
  actions/                               "use server" mutations
  lib/                                   domain logic, auth, settings, validations
  lib/queries/                           read functions (add as you touch pages)
  lib/seo/                               metadata, JSON-LD
  components/ui/                         existing base primitives (button, input, card, badge, table...)
  components/ds/                         page-level patterns (ProfileCard, FormSection, EmptyState...)
  components/shared/                     domain-aware pieces used by several areas
  components/layout/                     header, footer, sidebar, topbar
  components/motion/                     Reveal
  styles/                                ui-kit.css, motion.css
```

## Choosing a component
1. Search `ui/`, `ds/`, `shared/` first.
2. Extend with a variant or prop. Do not copy a file to change a style.
3. Where `ui/` and `ds/` overlap (button, badge, card, empty state, file upload), keep the one the area
   already uses. Do not mix both in one view. Propose consolidation separately.
4. New component: route-only goes beside the route; used twice goes to `shared/` (domain) or `ds/` (generic).

## Dependency direction
`app -> components -> lib`. `ui` and `ds` never import Prisma, actions or session code.
