# UI consistency

## KOBAEC public card references

- Treat `AgencyCard` on `/members` and `ProfileCard` on `/executive-committee` as the
  canonical public card patterns. Reuse the matching component instead of inventing a
  third card style; keep agency-directory and people/committee content distinct.
- Keep the institutional palette restrained: existing brand, card, muted, border, and
  semantic status tokens only. Use `bg-ds-*-soft` and `text-ds-*-ink` for status badges;
  never introduce an arbitrary dark outline or a new accent color.
- Preserve the corporate boxy frame language: 6px card/frame radius (`rounded-ds-card`),
  4px control/photo/badge radius (`rounded-ds-control`, `rounded-ds-photo`), crisp `1px`
  `border-border` surfaces, and minimal hairline shadows (`shadow-ds-card`, subtle
  `shadow-ds-lift` on hover). Avoid bubbly pill controls, heavy drop shadows, or
  double-nested concentric frames.
- Agency cards use `ProfileCard`'s framed inset media treatment on the top logo showcase (`rounded-ds-card border border-border bg-card p-1.5 shadow-ds-card` outer card with a `rounded-ds-photo bg-muted` inset logo area) paired with a clean white (`bg-card`) corporate content body below containing agency name (with verified seal only for active agencies in good standing), right-aligned truthful status badge, city, horizontal ID No & standing metadata row, and a full-width primary action button.
- Committee cards prioritize portrait or initials, name and role, verified seal only
  when the source record warrants it, and concise term metadata. Keep public contact
  details in the existing position below the card.
- Keep cards visually equal within a grid; do not single out the middle card or add
  decorative gradients, outlines, badges, or motion. Preserve the existing text-legibility
  fade and subtle hover behavior where the component already uses them.

- Colors: existing tokens only. Status uses `bg-ds-*-soft text-ds-*-ink` with a text label.
- Spacing on a 4px grid: 4, 8, 12, 16, 20, 24, 32, 48, 80.
- Radius: control/badge/photo 4px (`rounded-ds-control`), card/frame 6px (`rounded-ds-card`).
- Heights: buttons 36/44/48px; inputs 48px with 16px text; touch targets 44px.
- Type: `Caladea` (`--font-serif`, weights 400/700) strictly for large display headlines (`h1`, `SectionHeading` `h2`, and major section titles); `Manrope` (`--font-sans`) for all cards, card titles (`h2`/`h3`/`h4` inside cards), body copy, stats numerals, and UI controls; one `h1`; sentence case.
- One primary action per view. Destructive actions need confirmation.
- Verified seal only when the record is active and in good standing (confirm the rule in code).
- Forms: label above, optional marked, error below and linked, no placeholder-as-label, keep input on error.
- Tables: usable at 360px (stack or contained scroll). No page-level horizontal scroll.
- Both themes, keyboard use, visible focus, WCAG 2.2 AA contrast.
- Copy: plain verbs, same wording through a flow, errors say how to fix.
