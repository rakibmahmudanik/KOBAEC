# UI consistency

## KOBAEC public card references

- Treat `AgencyCard` on `/members` and `ProfileCard` on `/executive-committee` as the
  canonical public card patterns. Reuse the matching component instead of inventing a
  third card style; keep agency-directory and people/committee content distinct.
- Keep the institutional palette restrained: existing brand, card, muted, border, and
  semantic status tokens only. Use `bg-ds-*-soft` and `text-ds-*-ink` for status badges;
  never introduce an arbitrary dark outline or a new accent color.
- Preserve the established frame language: 28px outer radius, 21px inner/photo radius,
  7px inset, and existing card/lift shadows. Use the existing muted inner surface and
  card surface for hierarchy rather than extra decoration.
- Agency cards prioritize logo or building mark, agency name and city, a truthful
  status badge, membership ID and standing, then one clear pill action. Keep labels and
  status visible; show the verified seal only for active agencies in good standing.
- Committee cards prioritize portrait or initials, name and role, verified seal only
  when the source record warrants it, and concise term metadata. Keep public contact
  details in the existing position below the card.
- Keep cards visually equal within a grid; do not single out the middle card or add
  decorative gradients, outlines, badges, or motion. Preserve the existing text-legibility
  fade and subtle hover behavior where the component already uses them.

- Colors: existing tokens only. Status uses `bg-ds-*-soft text-ds-*-ink` with a text label.
- Spacing on a 4px grid: 4, 8, 12, 16, 20, 24, 32, 48, 80.
- Radius: control 8px, card 14px, profile frame 28px. Pill only inside profile cards.
- Heights: buttons 36/44/48px; inputs 48px with 16px text; touch targets 44px.
- Type: existing font; weights 400/500/600; one `h1`; sentence case.
- One primary action per view. Destructive actions need confirmation.
- Verified seal only when the record is active and in good standing (confirm the rule in code).
- Forms: label above, optional marked, error below and linked, no placeholder-as-label, keep input on error.
- Tables: usable at 360px (stack or contained scroll). No page-level horizontal scroll.
- Both themes, keyboard use, visible focus, WCAG 2.2 AA contrast.
- Copy: plain verbs, same wording through a flow, errors say how to fix.
