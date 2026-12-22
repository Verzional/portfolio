---
trigger: model_decision
description: >-
  Empirical post-mortems and framework/deployment traps (LP-XXX) specific to
  this portfolio. Consult before modifying stateful, animated, portal, or
  asset-sensitive code, and append after resolving non-obvious bugs.
---

# Learned Patterns Ledger (`LP-XXX`)

> Keep entries concise (<= 6 lines each). Prune or archive obsolete entries if this ledger exceeds 25 patterns to prevent context bloat.

| ID | Category | Title | Heuristic Summary | Date |
| :-- | :-- | :-- | :-- | :-- |
| **LP-001** | Performance | Next Image Fill Sizes Prop | Always pass responsive `sizes` on `<Image fill>` to prevent fetching oversized 4K variants. | 2026-09-17 |
| **LP-002** | Animation | No Motion Layout Prop for Width | Never use Motion `layout` on responsive width containers; use CSS `transition-sidebar` / `transition-[width]`. | 2026-09-10 |
| **LP-003** | React 19 | React Compiler No Manual Memoization | With `reactCompiler: true`, omit manual `React.memo`, `useMemo`, and `useCallback`. | 2026-09-11 |
| **LP-004** | Portals | SidebarPortal requestAnimationFrame | Mount `#sidebar-root` portals via `<SidebarPortal>` RAF guard to survive `AnimatePresence mode="wait"`. | 2026-09-12 |
| **LP-005** | Layout | Responsive 5-Tab Sidebar Fit | Size 5 desktop sidebar tabs with `w-11 md:w-9.5 xl:w-11.5` and `gap-2 md:gap-2.5` to prevent clipping. | 2026-10-03 |
| **LP-006** | Deployment | Lowercase Public Asset Filenames | Keep all `public/` filenames lowercase so macOS dev matches case-sensitive Linux/Vercel builds. | 2026-12-23 |
| **LP-007** | UI / A11y | Box-Shadow & Dark Sidebar Contrast | Prefer `box-shadow` over `filter: drop-shadow` on cards and verify WCAG AA contrast on muted sidebar/mobile labels. | 2026-12-23 |

## Detailed Profiles

### LP-001: Next Image Fill Sizes Prop
- **Context / Problem:** `<Image fill>` without `sizes` defaults to `100vw` / largest `deviceSizes` variant, hurting LCP and bandwidth.
- **Bad Pattern:** `<Image src={img} fill={true} alt="..." />` without `sizes`.
- **Rule / Good Pattern:** Always supply viewport-accurate `sizes` (e.g., `sizes="(max-width: 768px) 100vw, (max-width: 1280px) 60vw, 50vw"`).

### LP-002: No Motion Layout Prop for Responsive Widths
- **Context / Problem:** Motion's `layout` prop injects fixed inline pixel widths (`width: 384px`) when transitioning Home (`40%`) to subpages (`20%`), breaking Tailwind breakpoints on resize.
- **Bad Pattern:** `<motion.aside layout className="w-full md:w-[35%] lg:w-[20%]" />`.
- **Rule / Good Pattern:** Use pure CSS `transition-sidebar` (`transition-property: width`) on `<aside>`.

### LP-003: React 19 Compiler No Manual Memoization
- **Context / Problem:** Next.js 16 runs `babel-plugin-react-compiler` (`reactCompiler: true`), automatically memoizing components and expressions.
- **Bad Pattern:** Wrapping derived arrays/handlers in manual `useMemo`, `useCallback`, or `React.memo`.
- **Rule / Good Pattern:** Write direct inline derivations and let the React Compiler optimize natively unless ESLint flags a specific dependency issue.

### LP-004: SidebarPortal requestAnimationFrame Mount Guard
- **Context / Problem:** Portaling into `#sidebar-root` during `AnimatePresence mode="wait"` route transitions can fail when `#sidebar-root` is not yet mounted.
- **Bad Pattern:** Calling `createPortal(children, document.getElementById("sidebar-root"))` directly.
- **Rule / Good Pattern:** Always wrap subpage menus in `<SidebarPortal>`, which polls for `#sidebar-root` via `requestAnimationFrame` with deterministic cleanup.

### LP-005: Responsive 5-Tab Sidebar Fit
- **Context / Problem:** Adding a 5th category (`DESKTOP`) overflowed the 20% desktop sidebar (288px at 1440px) when tabs used `w-14` and `gap-3`.
- **Bad Pattern:** Fixed wide tab widths (`w-14`) and `gap-3` inside subpage sidebars.
- **Rule / Good Pattern:** Use `w-11 md:w-9.5 xl:w-11.5` and `gap-2 md:gap-2.5` so all 5 tabs fit within 280px.

### LP-006: Lowercase Public Asset Filenames for Linux Deployments
- **Context / Problem:** Mixed-case filenames in `public/images/backgrounds/` resolved on case-insensitive macOS but returned 404 on Vercel's case-sensitive Linux filesystem.
- **Bad Pattern:** Capitalized or mixed-case image filenames referenced from lowercase paths (or vice versa).
- **Rule / Good Pattern:** Name all new assets under `public/images/` in strict lowercase kebab-case and verify exact path casing in `app/` and `data/`.

### LP-007: Box-Shadow Over Filter Drop-Shadow & Dark Sidebar Contrast
- **Context / Problem:** `filter: drop-shadow` on layered tarot/dossier cards produced duplicate outer shadows, and low-opacity muted text in dark sidebar slots and mobile secondary buttons failed WCAG AA contrast.
- **Bad Pattern:** Nesting CSS `drop-shadow` filters on composite cards or using dim muted text tokens on dark surfaces without contrast verification.
- **Rule / Good Pattern:** Use `box-shadow` for card elevation and verify >= 4.5:1 text contrast on sidebar category/company slots and mobile action buttons.

## Entry Template

### LP-XXX: [Concise Pattern Title]
- **Context / Problem:** [What failed, error codes encountered, or subtle platform/framework trap.]
- **Bad Pattern:** [What causes the issue.]
- **Rule / Good Pattern:** [Exact invariant or pattern to follow.]
