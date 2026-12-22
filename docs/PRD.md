# Product Requirements — Verzional's Portfolio

- **Status:** Active
- **Last Updated:** 2026-12-23

## 1. Problem & Target User

Engineering recruiters, hiring managers, and technical peers evaluating Verzional (`verzional.com`) need a fast, memorable way to inspect shipped projects, work experience, technical depth, and contact links. The portfolio differentiates itself through an authentic **Yakuza & Persona video game HUD** experience without sacrificing readability, mobile usability, or Core Web Vitals.

## 2. Core User Flows & Functional Requirements

1. **Home Command Menu (`/`):** Interactive vertical game menu (`Projects`, `Experience`, `Skills`, `Socials`, `Resume PDF`) that previews themed character backgrounds on hover/focus and navigates via click or keyboard (`W/S`, `Enter`).
2. **Projects Compendium (`/projects`):** Persona-style item catalog grouped across 5 filterable categories (including `DESKTOP`), displaying project carousel screenshots, tech tags, descriptions, and external repository/live deployment links.
3. **Experience Confidant Dossier (`/experience`):** Persona-style tarot & confidant timeline categorizing roles and milestones with arcana theming, ability breakdowns, and role details.
4. **Skills Combat Wheel (`/skills`):** Yakuza-style interactive stance ability wheel mapping technical skills across combat stances with spatial WASD / pointer navigation and heat dossier readouts.
5. **Socials Transit Map (`/socials`):** Kamurocho-inspired urban transit map linking directly to external social and developer profiles (`rel="noopener,noreferrer"`).
6. **Legal & Resume Access:** Standalone scrollable Privacy Policy route (`/privacy`) and direct access to the canonical Resume PDF in `public/`.
7. **Full Keyboard HUD Navigation:** Consistent arcade control scheme (`W/S`, `A/D`, `Q/E`, `Enter`, `Esc`) with an on-screen control legend (`components/control-legend.tsx`).

## 3. Explicit Non-Goals

- No backend database, headless CMS, or user authentication system—all portfolio content lives in version-controlled static TypeScript datasets (`data/`).
- No heavy WebGL / 3D engine runtime that compromises mobile load times or accessibility.
- No blog engine or server-side contact form handling PII.

## 4. Acceptance Criteria & Constraints

- **Responsive Parity:** Clean, non-clipping layouts at both mobile (`390px` / `< 768px`) and desktop (`1440px` / `>= 1280px`) viewports.
- **Accessibility:** WCAG AA text contrast (>= 4.5:1) across dark sidebar slots, parchment cards, and mobile action buttons; complete keyboard navigability.
- **Performance:** Optimized WebP imagery (`pnpm optimize-image`), responsive `next/image` `sizes` on all `fill` images, idle background preloading, and healthy Vercel Analytics / Speed Insights Core Web Vitals.
- **Deployment Target:** Production deployment on Vercel (case-sensitive Linux filesystem).
