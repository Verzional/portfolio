# DESIGN.md — Verzional's Portfolio Visual System

> Source of truth for visual tokens, typography, HUD geometry, and responsive layout invariants. Sync via Google Stitch exports (or direct token updates in `app/globals.css`) before introducing new screens.

## Palette & Surfaces

Defined as CSS custom properties in `app/globals.css` (`@theme inline`):

| Token | Value | Role |
| :--- | :--- | :--- |
| `--background` (`bg-background`) | `oklch(0 0 0)` (`#000000`) | Pure obsidian canvas |
| `--foreground` (`text-foreground`) | `oklch(1 0 0)` (`#FFFFFF`) | Primary high-contrast ink |
| `--primary` (`text-primary` / `bg-primary`) | `oklch(0.5474 0.2229 28.27)` | Persona / Yakuza crimson accent |
| `--secondary` (`bg-secondary`) | `oklch(0.4187 0.1487 29.49)` | Deep crimson secondary accent |
| `--muted` (`text-muted`) | `oklch(0.8452 0 0)` | Muted neutral metadata text |

### Signature Gradients (`app/globals.css`)
- **`bg-menu-select`:** Crimson-to-transparent horizontal sweep (`#d4030d` -> `#7d0400` -> `#510505` -> transparent) for focused menu selections.
- **`bg-divider`:** Centered silver fade rule (`transparent` -> `#cccccc` -> `transparent`).
- **`bg-sidebar-bleed` / `bg-sidebar-bleed-mobile`:** Solid black (`0–60%`) feathering to transparent (`85–100%`) to guarantee menu legibility over character art.
- **`bg-hero-glow` / `bg-hero-glow-mobile`:** Dual ambient radial blooms (Kamurocho cyan `rgba(37, 180, 226, 0.15)` + deep crimson `rgba(139, 20, 20, 0.25)`).

## Typography

Loaded in `app/layout.tsx` via `next/font/local` and `next/font/google`:

- **Display / Brush (`--font-edo-sz`):** `Edo SZ` (`public/fonts/edosz.woff2`) — Yakuza-inspired dramatic titles, section headers, and stance callouts.
- **Editorial / Serif (`--font-linux-biolinum`):** `Linux Biolinum` (`public/fonts/linux-biolinum.woff2`) — Persona-inspired menu slots, dossiers, and body copy.
- **UI Numeric / Label (`--font-lato`):** `Lato` (weight `700`) — Crisp HUD labels, serial badges, and tags.
- **Monospace (`--font-mono`):** Geist Mono fallback for technical metadata.

## Layout, Proportions & Framing

- **Viewport Model:** Full-viewport `h-dvh overflow-hidden` game shell (`components/app-shell.tsx`), except standalone scrollable document routes (`/privacy`).
- **Desktop Split (`>= 768px`):** Sidebar left (`order-1`), stage right (`order-2`).
  - Home sidebar: `md:w-[50%] lg:w-[40%]` (bleed: `md:w-[55%] lg:w-[45%]`).
  - Sub-route sidebar (`/projects`, `/experience`, `/skills`, `/socials`): `md:w-[35%] lg:w-[20%]` (bleed: `md:w-[40%] lg:w-[25%]`).
  - 5-tab category headers inside 20% sidebar: `w-11 md:w-9.5 xl:w-11.5` with `gap-2 md:gap-2.5`.
- **Mobile Split (`< 768px`):** Stage top (`order-1 h-[50%]`), menu bottom (`order-2 h-[50%]`).
- **Character Art Framing:** Off-center backgrounds use `object-[90%_center] md:object-center` on Home and `object-[75%_center] md:object-center` on sub-routes, with tuned per-art opacity (`opacity-4` to `opacity-15`).

## Component, Elevation & Motion Rules

- **Angular Geometry:** Slanted tabs, badges, and buttons apply `-skew-x-12` with inner `skew-x-12` text compensation or polygon `clip-path`.
- **Elevation:** Use CSS `box-shadow` on composite cards (avoid nested `filter: drop-shadow`).
- **Contrast & Active States:** Active slots invert foreground/background with `[-webkit-text-stroke:0.5px_currentColor]`; text over screenshots requires dark scrims or opaque parchment cards; all labels and mobile buttons must satisfy WCAG AA (>= 4.5:1).
- **Motion Physics (`motion/react`):**
  - Sidebar width uses pure CSS `transition-sidebar` (`width 500ms cubic-bezier(0.16, 1, 0.3, 1)`), never Motion `layout`.
  - Background & panel transitions use punchy weighted easing `ease: [0.33, 1, 0.68, 1]` with subtle scale shifts (`1.03 -> 1 -> 0.98`, `0.3s–0.4s`).
- **Keyboard HUD Parity:** Every interactive view preserves `W/S`, `A/D`, `Q/E`, `Enter`, and `Esc` navigation alongside mouse/touch interaction.
