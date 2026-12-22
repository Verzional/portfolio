# AGENTS.md — Verzional's Portfolio

Interactive Yakuza & Persona-inspired developer portfolio (`verzional.com`) showcasing projects, career experience, skills, and socials with tactile keyboard-first game HUD navigation.

- **Stack:** Next.js 16 (App Router, `reactCompiler: true`), React 19, TypeScript 5, Tailwind CSS v4, Motion (`motion/react`), `lucide-react`, `pnpm` — Web UI
- **Branch Flow:** Direct to `main` (optional `preview` / `staging` branches) · Conventional Commits (`feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`; `style` is formatting-only, never CSS/UI) enforced via `.husky/` + `commitlint.config.mjs`; never bypass git hooks (`--no-verify`).

## Directory Map

```text
portfolio/
├── AGENTS.md
├── DESIGN.md              # HUD palette, typography, layout & motion tokens
├── docs/                  # PRD, architecture, tasks, ADR log (Notebook sources)
├── .agents/
│   ├── hooks.json         # Fail-closed PreToolUse secret/lockfile/bloat/force-push guard
│   ├── rules/             # Trigger-gated rules (stack.md, ui.md, learned-patterns.md)
│   └── skills/perf-audit/ # Bundle, image sizing, LCP & animation frame-rate audit
├── app/                   # App Router pages & route-local _components/
├── components/            # AppShell, Sidebar, SubMenu, SidebarPortal, ControlLegend
├── data/                  # Static TS datasets (projects, experience, skills, socials, nav)
├── hooks/                 # Custom hooks (use-menu, use-categories, use-idle-preload, use-valid-index)
├── lib/                   # Shared utilities (cn)
├── public/                # Static assets (lowercase WebP backgrounds, fonts, resume PDF)
└── scripts/               # Asset tooling (optimize-image.ts via pnpm optimize-image)
```

## Verification & Triage

- **Skip:** Markdown (`*.md`), comments, `.agents/` edits, static assets under `public/`, or purely cosmetic copy/spacing Tailwind tweaks.
- **Targeted First:** Run `pnpm typecheck` (`tsc --noEmit`) or `pnpm exec eslint <file>` on affected files before full verification.
- **Fast (`pnpm verify`):** Required after behavioral code, component props/state, hooks, utilities, or TypeScript type changes (`tsc --noEmit && eslint .`).
- **Full (`pnpm build`):** Required for App Router/routing changes, RSC boundaries, `next.config.ts` / dependency upgrades, or pre-release validation.
- **Triage:** Keep passing output concise. On failure, read exact `file:line` output, inspect surrounding code before editing, fix natively (never use `// eslint-disable` or `@ts-ignore`), and re-run until green.

## Reference Index (Read On Demand)

- `docs/ARCHITECTURE.md` — System map, `<AppShell>`/`<SidebarPortal>` boundaries, data flow, invariants
- `docs/TASKS.md` — Active backlog & Definition of Done
- `docs/PRD.md` — Scope, pages, keyboard UX flows, acceptance criteria, non-goals
- `docs/DECISIONS.md` — Append-only ADR log
- `DESIGN.md` — Visual tokens, typography, HUD geometry & responsive layout spec
- `.agents/rules/learned-patterns.md` — Empirical post-mortems (`LP-001`–`LP-007`)
- `.agents/skills/perf-audit/SKILL.md` — Bundle, image sizing, LCP & animation audit skill
