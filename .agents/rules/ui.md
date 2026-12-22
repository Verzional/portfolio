---
trigger: glob
globs: "*.tsx, *.jsx, *.css"
description: >-
  Yakuza and Persona HUD styling, Tailwind v4 tokens, sidebar layout
  proportions, mobile framing, and WCAG accessibility invariants.
---

# UI, HUD Layout & Accessibility Standards

- **Visual Truth:** Follow `DESIGN.md` and CSS theme tokens in `app/globals.css` (`bg-background`, `text-foreground`, `text-muted`, `--color-primary`, `--color-secondary`, and custom `--background-image-*` utilities). Avoid ad-hoc hex colors except where required for graphic shadows.
- **Native Tailwind First:** Prefer native Tailwind v4 utilities (e.g., `h-13`, `text-sm`, `tracking-widest`) over arbitrary brackets (`h-[52px]`, `text-[14px]`). Reserve arbitrary values for exact graphic shadows or tuned percentage anchors.
- **HUD Geometry & Elevation:** Slanted cards, tabs, and buttons use polygon clip-paths or `-skew-x-12` transforms with compensating `skew-x-12` child spans. Prefer CSS `box-shadow` over `filter: drop-shadow` on cards to avoid duplicate or clipped outer shadows.
- **Sidebar Proportions:** Preserve `components/app-shell.tsx` desktop widths (`Home: md:w-[50%] lg:w-[40%]`, `Sub-routes: md:w-[35%] lg:w-[20%]`). Multi-tab headers (such as 5 category tabs) must fit within the 20% desktop sidebar without horizontal overflow or clipping.
- **Mobile Background Anchoring:** For off-center landscape illustrations rendered with `object-cover`, use tuned percentage anchors (e.g., `object-[90%_center] md:object-center` on Home, `object-[75%_center] md:object-center` on subpages) rather than generic `object-center` or `object-right`.
- **Contrast, Hover Symmetry & Keyboard Parity:** Back text over screenshots with gradient scrims or opaque parchment surfaces. Pair every `hover:bg-*` with contrast-checked dark-mode text, use inverted active menu slots (`[-webkit-text-stroke:0.5px_currentColor]`), meet WCAG AA contrast on muted labels/buttons, and preserve keyboard navigation (`W/S`, `A/D`, `Q/E`, `Enter`, `Esc`).
- **Visual Check:** When changing layout or visual states, verify at `http://localhost:3000` across both mobile (`< 768px`, e.g. `390px`) and desktop (`> 1280px`, e.g. `1440px`) viewports.
