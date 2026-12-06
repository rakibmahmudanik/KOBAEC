# Motion

Calm and short. Motion supports reading; it never delays it.

## Tokens (`styles/motion.css`)
| Token | Value | Use |
|---|---|---|
| `--m-fast` | 150ms | hover, press |
| `--m-base` | 250ms | menus, dialogs |
| `--m-slow` | 450ms | section entrance |
| `--m-distance` | 12px | vertical and horizontal travel |
| `--m-step` | 70ms | stagger gap, 8 items maximum |
| ease | cubic-bezier(0.2, 0, 0, 1) | all |

## Catalogue
| Effect | How | Use for |
|---|---|---|
| Fade | `m-in m-fade` | status messages |
| Fade up | `m-in m-up` or `<Reveal>` | default for sections |
| Fade down | `m-in m-down` | dropdowns, notices |
| Fade left / right (travel direction) | `m-in m-left` / `m-right` | two-column text and media. Becomes fade up below 768px |
| Scale in | `m-in m-scale` | dialogs, verification result |
| Stagger on load | `m-stagger` on the parent | short card rows above the fold |
| Stagger on scroll | `<Reveal stagger>` | card grids below the fold |
| Slide in panel | `m-slide-right` | mobile drawer |
| Slide open | `m-collapse` + `data-open` | accordion, optional fields |
| Hover lift | `m-lift` | clickable cards only |

```tsx
<Reveal><SectionHeading title="Why a KOBAEC membership matters" /></Reveal>
<Reveal stagger className="grid gap-6 md:grid-cols-3">{cards}</Reveal>
<Reveal effect="left">{text}</Reveal>

<div className="m-collapse" data-open={open}><div inert={!open}>{content}</div></div>
```

## Where
| Page | Allowed |
|---|---|
| Home, About | reveal per section, stagger on card grids |
| Members, News, Committee | stagger on first grid only; no replay on filtering |
| Verify | result scales in once; form never animates |
| Apply, auth | errors fade; optional parts slide open; fields never stagger |
| Portal, admin | dialogs, drawers, menus only |

## Rules
- One entrance effect per section, played once. At most one direction pair per page.
- Never animate the `h1`, hero text, main image or primary action on load (hurts LCP).
- Animate only `opacity`, `translate`, `scale`, `transform` (`m-collapse` is the one exception).
- Content must be readable without JavaScript, in print and with reduced motion.
- No loops, blinking, pulsing, bouncing, parallax, scroll hijacking, count-up or page transitions.
- Suspended or error states get no celebratory motion.
- Do not stack `Reveal` inside `Reveal`, or mix it with `m-lift` on the same element (wrap instead).
- Public pages use AOS (`aos`, imported in `globals.css` before `styles/motion.css`, initialized via `<AosInit />` inside pages that use `data-aos`) sparingly: `duration: 600`, `ease-out-quart`, `once: true`, `throttleDelay: 30`, subtle `16–20px` / `scale(0.96)` travel in `styles/motion.css`, per-card stagger only on primary card grids (stats `zoom-in`, value/member/committee cards `fade-up`), single container `fade` or opposing `fade-right`/`fade-left` on split blocks, static headings/CTAs, mobile vertical fallback on `<768px`, and disabled on `prefers-reduced-motion: reduce`.
- **AOS 50ms rule**: `aos/dist/aos.css` only defines `duration` and `delay` selectors in exact `50ms` increments (`50, 100, 150, 200, ... 600`). Always use multiples of `50` (e.g. `0, 100, 200, 300`) — non-multiples fall back to `0s` and snap without animating.
- Never put `data-aos` on the `h1`, hero text, main image or primary action on load.
