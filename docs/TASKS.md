# Tasks & Active Milestone — Verzional's Portfolio

- **Current Milestone:** Ongoing Portfolio Maintenance & Content Updates
- **Last Updated:** 2026-12-23

## Active Sprint / Next Up

- [ ] **T-001:** Verify workspace `PreToolUse` guard hook registration in `agy` (`/hooks`) — _Files:_ `.agents/hooks.json`, `.agents/hooks/pre-tool-guard.sh` · _Verify:_ `/hooks`
- [ ] **T-002:** Keep `data/projects.ts` (via `pnpm github-snapshot` / `/sync-projects`), `data/experience.ts`, and `public/Valentino-Manuel-Gunawan-Resume.pdf` synchronized with latest shipped work — _Files:_ `data/`, `public/` · _Verify:_ `pnpm verify`

## Backlog

- [ ] **T-003:** Run periodic performance & image audit using `.agents/skills/perf-audit/SKILL.md` after adding new project screenshots — _Files:_ `public/images/`, `app/projects/_components/` · _Verify:_ `pnpm build`
- [ ] **T-004:** Audit mobile (`390px`) and desktop (`1440px`) keyboard navigation & WCAG AA contrast whenever adding new categories or HUD panels — _Files:_ `app/`, `components/` · _Verify:_ `pnpm verify`

## Definition of Done

- Matches `docs/PRD.md`, `docs/ARCHITECTURE.md`, and `DESIGN.md` tokens/proportions.
- Fast gatekeeper (`pnpm verify`) passes with zero lint suppressions (`// eslint-disable`) or `@ts-ignore`.
- Full gatekeeper (`pnpm build`) passes for routing, RSC boundary, config, or release updates.
- Any newly discovered framework/deployment trap is logged in `.agents/rules/learned-patterns.md`.
