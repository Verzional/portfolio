# Architectural Decision Log — Verzional's Portfolio

Append-only record of non-trivial technical choices. Keep entries compact; split into `docs/adr/` only if this log exceeds ~20 ADRs.

## ADR-001: Next.js 16 App Router with React 19 Compiler
- **Date:** 2026-09-11 · **Status:** Accepted
- **Context:** Interactive HUD views (skill wheel, tarot dossier, carousels) re-render frequently on keyboard/pointer input, while manual `useMemo`/`useCallback` boilerplate obscures component logic.
- **Decision:** Enable `reactCompiler: true` in `next.config.ts` with `babel-plugin-react-compiler` on Next.js 16 + React 19, keeping Server Component route shells for metadata and leaf `"use client"` interactive views.
- **Consequences:** Automatic fine-grained memoization without manual hook wrappers; requires strict adherence to Rules of React and ESLint without suppressions (`LP-003`).

## ADR-002: Shared `<AppShell>` with `<SidebarPortal>` (`#sidebar-root`)
- **Date:** 2026-09-12 · **Status:** Accepted
- **Context:** Navigating between Home and subpages requires smooth sidebar width morphing and continuous background crossfades without unmounting the global shell, yet each subpage owns unique category tabs and slot lists.
- **Decision:** Keep the shell mounted in `app/layout.tsx` and expose a `#sidebar-root` mount target that subpages populate via `<SidebarPortal>` using a `requestAnimationFrame` readiness guard.
- **Consequences:** Seamless cross-route HUD continuity; all subpage menus must mount through `<SidebarPortal>` rather than direct `createPortal` (`LP-004`).

## ADR-003: Pure CSS `transition-sidebar` Over Motion `layout` Prop
- **Date:** 2026-09-10 · **Status:** Accepted
- **Context:** Animating sidebar width transitions (`40%` <-> `20%`) with Motion's `layout` prop wrote fixed inline pixel widths that broke Tailwind responsive breakpoints when resizing the viewport.
- **Decision:** Use a dedicated Tailwind `@utility transition-sidebar` (`transition-property: width; 500ms cubic-bezier(0.16, 1, 0.3, 1)`) for responsive container widths and reserve `motion/react` for opacity, transform, and SVG transitions.
- **Consequences:** Responsive percentage widths stay intact on resize with zero layout thrash (`LP-002`).

## ADR-004: Static TypeScript Datasets Over Headless CMS
- **Date:** 2026-09-01 · **Status:** Accepted
- **Context:** Portfolio content updates are developer-authored, infrequent, and tightly coupled to custom visual metadata (arcana types, skill wheel coordinates, category icons).
- **Decision:** Store all portfolio content as strongly typed TypeScript modules under `data/` and optimize local imagery to WebP via `scripts/optimize-image.ts`.
- **Consequences:** Zero external runtime latency, full compile-time type safety, and instant git-tracked updates; content edits require a repository commit and Vercel deploy.

## ADR-005: Tailwind CSS v4 Native `@theme` Tokens
- **Date:** 2026-07-23 · **Status:** Accepted
- **Context:** The dark obsidian/crimson HUD aesthetic relies on shared OKLCH color variables, custom display fonts, and multi-stop radial/linear gradients.
- **Decision:** Centralize all colors, font variables, and gradient backgrounds inside `app/globals.css` using Tailwind CSS v4 `@theme inline` and `@utility` directives.
- **Consequences:** Single CSS source of truth without a legacy `tailwind.config.*` file; components consume semantic utility classes documented in `DESIGN.md`.
