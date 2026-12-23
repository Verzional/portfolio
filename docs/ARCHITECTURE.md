# Architecture — Verzional's Portfolio

- **Status:** Active
- **Last Updated:** 2026-12-23

## 1. System Overview

Verzional's Portfolio is a static-data-driven Next.js 16 App Router application deployed on Vercel. A persistent client `<AppShell>` orchestrates full-bleed themed backgrounds, responsive sidebar widths, and route transitions, while each sub-route mounts its own contextual sidebar menu into `#sidebar-root` via `<SidebarPortal>`.

```mermaid
flowchart TD
  Layout["app/layout.tsx (RSC + Fonts + Vercel Telemetry)"] --> Shell["components/app-shell.tsx (Client Shell)"]
  Shell --> Bg["Animated WebP Backgrounds + Idle Preload"]
  Shell --> HomeMenu["components/sidebar.tsx (Home Route)"]
  Shell --> SidebarRoot["#sidebar-root Container (Sub-Routes)"]
  Shell --> RoutePage["app/*/page.tsx (RSC Metadata) -> client.tsx"]
  RoutePage -->|SidebarPortal RAF| SidebarRoot
  RoutePage --> LocalUI["app/*/_components/*"]
  RoutePage --> Hooks["hooks/ (use-menu, use-categories, use-valid-index)"]
  RoutePage --> Data["data/ (Static TS Datasets)"]
```

## 2. Module Boundaries & Dependency Direction

- `app/` -> `components/`, `hooks/`, `data/`, `lib/` (top-level routes and route-local `_components/` compose shared primitives; routes must not import another route's `_components/`).
- `components/` -> `hooks/`, `data/`, `lib/` (shared chrome: `AppShell`, `Sidebar`, `SubMenu`, `SidebarPortal`, `ControlLegend`).
- `hooks/` -> React / Next navigation / pure helpers only (no UI component imports).
- `data/` -> Pure TypeScript types and static datasets only (zero React/DOM dependencies).
- `lib/` -> Pure utility helpers (`cn` via `clsx` + `tailwind-merge`).
- `scripts/` -> Standalone developer tooling (`optimize-image.ts`, `github-projects-snapshot.ts` + `github-sync.config.json`, `repomix.sh` via `tsx`).

## 3. Core Data Flow & State Ownership

- **Static Content Source of Truth:** All projects, experience entries, skill nodes/connections, social links, and navigation items live in `data/*.ts`.
- **Cross-Shell Hover Previews:** `components/sidebar.tsx` dispatches a browser `CustomEvent<string>("preview-route")` listened to by `components/app-shell.tsx` to crossfade home background illustrations on hover/focus.
- **Portal Synchronization:** `components/sidebar-portal.tsx` uses a `requestAnimationFrame` mount loop to resolve `#sidebar-root` safely across Motion's `<AnimatePresence mode="wait">` transitions.
- **Interactive Menu State:** Subpages manage active categories, item selection, index clamping, and keyboard bindings (`W/S`, `A/D`, `Q/E`, `Enter`, `Esc`) through `hooks/use-categories.ts`, `hooks/use-menu.ts`, and `hooks/use-valid-index.ts`.
- **Idle Preloading:** `hooks/use-idle-preload.ts` defers rendering hidden background `<Image>` tags until browser idle so route/hover transitions remain instantaneous without blocking LCP.
- **Dev-Time Curated Project Sync (ADR-004):** `scripts/github-projects-snapshot.ts` (`pnpm github-snapshot`) reads `scripts/github-sync.config.json` and uses the local `gh` CLI at dev time to emit compact, bounded metadata/stack/README digests with per-project evidence audits (`evidenceLevel`, `verifiedTags`, `unverifiedTags`, `gaps`) and an optional safe `--local <target>=<dir>` inspection fallback (manifests + bounded `.swift` import headers; lockfiles, `.env*`, build dirs, and `.pbxproj` skipped) for `.agents/skills/sync-projects/SKILL.md` (`/sync-projects`). Zero runtime GitHub API calls, server routes, or CMS dependencies enter the Next.js bundle.
- **Standalone Routes:** `/privacy` bypasses the split HUD chrome inside `AppShell` to render a standard scrollable document container.

## 4. Non-Negotiable Invariants

- **React 19 Compiler (`next.config.ts`):** `reactCompiler: true` is enabled; avoid manual `React.memo`, `useMemo`, and `useCallback`.
- **CSS-Driven Sidebar Transitions:** `AppShell` animates sidebar width exclusively with CSS `transition-sidebar` (never Motion `layout`).
- **Responsive `next/image` Sizing:** Every `<Image fill={true}>` must specify responsive `sizes`.
- **Case-Safe Linux Assets:** All `public/images/` filenames remain strictly lowercase to prevent macOS-to-Vercel 404 mismatches.
- **External Link Safety:** Every `_blank` link or `window.open` passes `noopener,noreferrer`.
