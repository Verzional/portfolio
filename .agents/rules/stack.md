---
trigger: glob
globs: "*.ts, *.tsx, *.js, *.jsx, *.mjs"
description: >-
  Next.js 16, React 19 Compiler, TypeScript, Motion v12, and portal
  architecture invariants for this portfolio codebase.
---

# Next.js 16 & TypeScript Architecture Invariants

## Module Boundaries & Ownership
- **App Router & RSC:** Keep pages as Server Components by default, export explicit route `metadata` (with `title` for the layout template), and isolate interactive UI in leaf `"use client";` components (e.g., `app/<route>/client.tsx` and `app/<route>/_components/`).
- **Portals (`<SidebarPortal>`):** Subpages render their sidebar UI by portaling `<SubMenu>` via `<SidebarPortal>` into `#sidebar-root` inside `components/app-shell.tsx`. Never call `createPortal` directly on `#sidebar-root` without the `requestAnimationFrame` mount guard.
- **Pure Core / Imperative Shell:** Keep domain/data transforms and coordinate math pure and deterministic (no DOM mutations or impure calls like `Math.random()` inside render bodies).
- **Static Data Layer:** Keep content datasets in `data/` strongly typed; keep shared UI in `components/`, reusable interaction state in `hooks/`, and helpers in `lib/`.

## React 19 Compiler, Motion & Typing Hygiene
- **React 19 Compiler (`reactCompiler: true`):** Do not write manual `React.memo`, `useMemo`, or `useCallback` unless strictly required by an ESLint dependency warning.
- **State & Effects:** Derive state during render rather than syncing state/props into `useRef` via `useEffect`. Clean up every event listener, timer, and `requestAnimationFrame` deterministically.
- **Strict Typing & Clean Linting:** Ban `any` (use `unknown` with narrowing) and `@ts-ignore`. Provide explicit return types on exported functions and public interfaces. Satisfy ESLint natively—never add `// eslint-disable` comments.
- **Inline Section Comments:** Use concise Title Case headers without trailing punctuation for logical section breaks (e.g., `// Track Active Skill Node`, `// Render Inner Parchment`).
- **Motion v12 (`motion/react`):** Always import from `"motion/react"`, never `"framer-motion"`. Never use Motion's `layout` prop on responsive width containers—use CSS `transition-sidebar` / `transition-[width]`. Use weighted transitions (e.g., `ease: [0.33, 1, 0.68, 1]`, subtle `scale` shifts `1.03 -> 1 -> 0.98`).

## Media, Assets & Security
- **Next.js Image Optimization:** Use `Image` from `next/image` for raster assets. Always supply responsive `sizes` whenever `fill={true}` is set.
- **Case-Safe Asset Names:** Keep all asset filenames under `public/` strictly lowercase so macOS local development matches case-sensitive Linux/Vercel deployments.
- **Boundary Validation & External Links:** Validate untrusted URL params or browser storage values at boundaries. Always include `"noopener,noreferrer"` on `window.open(..., "_blank")` and `<a target="_blank" rel="noopener,noreferrer">`.
