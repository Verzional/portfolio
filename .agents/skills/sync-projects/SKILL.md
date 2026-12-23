---
name: sync-projects
description: Curated dev-time workflow to refresh existing portfolio projects, run evidence-backed tech-stack audits, inspect optional local clones, and evaluate new GitHub repos using the black-box snapshot script.
disable-model-invocation: true
---

# Sync Projects (Curated GitHub Pipeline)

Keep `data/projects.ts` strictly curated, 100% factual, readable, and aligned with ADR-004 (static TypeScript datasets — zero runtime GitHub API calls or CMS dependencies).

## Hard Rules

- **Never** run raw `gh api` calls, `gh repo view`, or read lockfiles (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `Cargo.lock`, `go.sum`, `Podfile.lock`, `composer.lock`), `.env*`, keys/certs, or raw `.xcodeproj/project.pbxproj` files.
- **Always** use `pnpm github-snapshot` as the sole GitHub and local-clone intake layer.
- **Never** guess, invent, or silently keep unverified `techStack` items or feature claims.
- **Never** hardcode local machine paths in any committed file.
- **Never** place a `PRIVATE` repo URL into public `githubUrl` unless the user explicitly overrides it.
- **Never** auto-commit or push changes.

## Workflow

### 1. Black-Box Curated Intake (Full Roster)

Choose the exact command matching the invocation:

- **Default (`/sync-projects`):**
  Run `pnpm github-snapshot`. This deep-enriches existing GitHub-linked entries (`existingProjects`), includes `unlinkedProjects` for full-roster auditing, and checks any public repo tagged with `curatedTopic` from `scripts/github-sync.config.json`.
- **Explicit add (`/sync-projects --add owner/repo`):**
  Run `pnpm github-snapshot --add owner/repo` (add `--only-added` when the user only wants to add without auditing older entries). Repeat `--add` for multiple repos.
- **Local-clone inspection (`--local <target>=<dir>`, repeatable):**
  Pass `--local <id-or-slug-or-owner/repo>=<dir>` to safely scan manifests, README, `.swift` imports/patterns, Laravel `config/database.php`, TS realtime config (`Soketi`), and Unity `Assets/Scripts` signals (depth <= 4; lockfiles, `.env*`, secrets, build dirs, `reference-project` docs, and `.pbxproj` skipped automatically). Works for both GitHub-linked repos and `unlinkedProjects`. Never persist local paths into repository files.
  - **Crawl first, ask last:** When a user provides a local directory and a tag still shows as unverified in the snapshot JSON, run targeted safe read-only checks directly on the local source (still excluding lockfiles, `.env*`, keys/certs, `.pbxproj`, and unrelated user papers/reference docs) before asking the user to confirm it.
  - **Local source beats stale remote README:** When `--local` is provided and conflicts with GitHub's README (e.g., older exchange lists), treat the local source code as the source of truth.
- **Discovery triage (`/sync-projects --discover`):**
  1. Run `pnpm github-snapshot --discover` (metadata-only, no READMEs or manifests).
  2. Present a compact ranked table of quality-scored candidates (`fullName`, `score`, `signals`, `language`, `pushedAt`, `description`).
  3. Ask the user which candidates to **Promote**, **Ignore permanently** (add to `ignoreRepos` in `scripts/github-sync.config.json`), or **Skip**.
  4. Only after the user picks repos to promote, run:
     `pnpm github-snapshot --only-added --add <repo1> --add <repo2>`
     to fetch deep stack/README data solely for the chosen repos.

### 2. Schema, Roster & Evidence Audit

Read `data/projects.ts` and `app/projects/client.tsx` to verify the live:

- `ProjectCategory` union and `ProjectLayout` type
- Sequential `id` numbering and current roster count (audit **every** entry: both `existingProjects` and `unlinkedProjects`)
- `ROMAN_NUMERALS` ceiling in `app/projects/client.tsx`
- Any `missingImages` or existing candidate directories reported by the snapshot JSON
- Every entry's `evidenceAudit` (`evidenceLevel`, `verifiedTags`, `unverifiedTags`, `noiseTags`, `gaps`)
- Config-backed exceptions in `scripts/github-sync.config.json`:
  - `retiredHomepageProjects` (`liveUrlStatus: "retired"`): do **not** propose adding `homepageUrl` as `liveUrl`
  - `noLocalRepoProjects` (`localRepoUnavailable: true`): do **not** block waiting for a local clone; keep existing tags untouched and audit description only

### 3. Zero-Guessing & Local-Clone Fallback Gate (Mandatory)

Whenever **any** project has:

- `evidenceLevel: "LOW"`
- empty `stackSignals`
- one or more `unverifiedTags`
- a missing or very short README
- a `fetchError`
- or is unlinked without a local scan

**Exceptions:** Skip the block for entries listed in `noLocalRepoProjects` (keep tags untouched, audit description only), and exhaust safe targeted searches inside any already-provided `--local` directory before asking the user about individual unverified tags.

Otherwise, **stop and ask the user before proposing final edits for that project.** Offer two concrete options:

1. **Quick chat answers:** Ask 1–2 targeted questions to verify the exact stack, feature, or link directly.
2. **Local-clone scan:** Ask the user to clone/point to a local folder, then re-run:
   `pnpm github-snapshot --local <id-or-slug>=<path>`
   (without ever writing that path into committed files).

### 3.5. Tag Pruning & Ordering Standard

Apply this policy consistently across every entry (no hard cap per project — remove noise only, keep meaningful headline tech):

- **Remove low-level / implicit OS & plumbing frameworks:** `ImageIO`, `AVFoundation`, `Metal`, `CoreGraphics`, `QuartzCore`, `NSPanel`, `Combine`, `UserNotifications`, `Observation`.
- **Remove non-headline helper, feature, or test noise:** `Unity Test Framework`, `QR Scanner`, `ANSI / TTY`, `Shell Scripting`.
- **Keep version labels as-is** (e.g., `Next.js 16 (App Router)`, `Swift 6`, `Go 1.22`, `Sparkle 2`).
- **Keep `Pusher` + `Soketi` together** when both are actively used.
- **Order `techStack` by impact & stack theme:**
  `Language → Framework / Engine → Standout Core / AI / Realtime Tech → Database / ORM → Auth → Styling / UI / Visuals → Helpers / Media / Infra`
  (For dual-stack projects like game + backend, group each stack's `Language → Framework / Engine` in sequence and end with the database.)

### 4. Description Standard (Sharp, Concise, No Stack Names)

Every proposed `desc` edit must follow these rules:

- Write **2 short, crisp sentences (~20–32 words total)** with a confident, grounded engineering voice — plain enough for recruiters, sharp enough for engineers.
- Cover **what the product is** and its **standout verified capabilities**.
- **Never duplicate `techStack` names inside `desc`:** Do **not** mention languages, frameworks, engines, databases, protocols, libraries, or updaters (e.g., omit `libghostty`, `SQLite`, `Judge0`, `WebSocket`, `RoomPlan`, `Gemini`, `Go`, `SpriteKit`, `GameKit`, `Sparkle`, `Unity`, `URP`, `SwiftData`, `Laravel`, `MySQL`, `GSAP`). Let `techStack` carry stack labels; let `desc` describe capabilities.
- **Avoid both extremes:**
  - **No dumbed-down tutorial phrasing:** Avoid *"a web app that helps X do Y"*, *"where players..."*, *"so you can browse without a connection"*, or similar filler that makes real engineering sound like a toy app.
  - **No buzzword soup / filler:** Avoid *"high-concurrency evaluation engine"*, *"sub-second telemetry"*, *"synthesizes tailored..."*, *"escalating combo momentum"*, *"modular hierarchical state machine"*, *"multi-band reasoning breakdowns"*, *"powered by"*.
- **Examples:**
  - **Buzzwordy (Bad):** *"A high-concurrency competitive programming evaluation engine featuring sub-second live leaderboard telemetry."*
  - **Dumbed down (Bad):** *"A web platform for running programming contests where participants submit code, get automatic test results, and track live rankings."*
  - **Stack leak (Bad):** *"Competitive programming platform supporting sandboxed Judge0 code execution and real-time WebSocket leaderboards."*
  - **Good:** *"Competitive programming platform with sandboxed code execution, automated test evaluation, and real-time leaderboards. Includes full admin tooling for problem authoring, test cases, and contest management."*

### 5. Numbered Confirmation Gate (Mandatory Before Any Edit)

Present proposed changes as a concise numbered checklist and wait for explicit user approval before modifying files:

1. **Full-Roster Audit (Both `existingProjects` and `unlinkedProjects`):** For each project, show:
   - `Evidence:` `HIGH` / `PARTIAL` / `LOW` (+ any gaps)
   - `Verified:` tags backed by `stackSignals`, `languages`, `readmeSummary`, local scan, or user answer
   - `Added:` newly evidenced tags worth adding
   - `Noise to prune:` any tags surfaced in `evidenceAudit.noiseTags`
   - `Removed/Unverified (needs confirmation):` existing tags with zero proof in fetched files or local source
   - `Description:` proposed copy (only if improving clarity, conciseness, voice, or fixing inaccurate claims — no jargon, no stack names)
   - `liveUrl:` preserve active TestFlight / itch.io / release links unless superseded; skip retired prod apps in `retiredHomepageProjects`
2. **New Curated Projects** (from `--add`, `portfolio` topic, or promoted `--discover` picks): For each repo, ask the user to confirm:
   - `categories` (drawn strictly from the live `ProjectCategory` union)
   - `layout` (`portrait` vs `landscape`)
   - Placement (insert/reorder vs. **swap out** a lower-priority project to keep the roster tight; if total projects would exceed `ROMAN_NUMERALS.length`, explicitly ask whether to swap an older entry or extend `ROMAN_NUMERALS` in `app/projects/client.tsx`)
   - **Screenshot source** (zero broken images: copy user-provided assets to `public/images/projects/<slug>/` with strictly lowercase filenames and optimize via `pnpm optimize-image <path> <width> <height> 85` matching the source aspect ratio, since the script overwrites in place and defaults to `1920x1080`; or defer adding the entry until screenshots exist)
   - **Visibility check:** flag any repo with `visibility: "PRIVATE"` and omit `githubUrl` unless the user explicitly overrides.
3. **Ignore List Updates** (if `--discover` ran): List exact `owner/name` entries to append to `scripts/github-sync.config.json` `ignoreRepos`.

### 6. Apply & Verify

After approval:

1. Apply only approved edits to `data/projects.ts` (plus `scripts/github-sync.config.json` `ignoreRepos` and `app/projects/client.tsx` `ROMAN_NUMERALS` if approved).
2. Keep `id` strings sequential (`"1"`, `"2"`, ...) matching roster order.
3. Run `pnpm verify` (and `pnpm build` if new projects, UI code, or images were added).
4. If new screenshots were added, remind the user to run `/perf-audit` (`T-003`).
5. Stop without committing so the user can review and test.
