# Verification Protocol

Match verification effort to the risk of the change instead of running heavyweight checks by default.

## When to Skip vs. Verify

- **Skip (`pnpm verify` and `pnpm build` not needed):**
  - Tailwind / CSS class tweaks (spacing, alignment, colors, shadows)
  - Copy, prose, or non-structural text edits
  - Static asset updates under `public/` (images, icons, PDFs)
  - Documentation or agent rule edits (`*.md`)
- **Run `pnpm verify` (`tsc --noEmit && eslint .`):**
  - Behavioral logic, component props/state, hooks, utilities, or TypeScript type/interface changes
- **Run `pnpm build` (`next build`):**
  - Routing/App Router changes, RSC boundaries, `next.config.*` / dependency changes, or final release validation

## Gatekeeper Commands

1. **Typecheck & Lint:**
   ```bash
   pnpm verify
   ```
   Runs `pnpm typecheck` (`tsc --noEmit`) and `pnpm lint` (`eslint .`).
2. **Production Build:**
   ```bash
   pnpm build
   ```
   Executes `next build` to verify production compilation and route generation.

## Triage Procedure (When Verification Runs and Fails)

1. **Read the exact error stack trace:** Extract filename, line number, and error code.
2. **Do not guess:** Inspect the broken line in context before editing.
3. **Fix the root cause natively:**
   - For type errors: resolve interface mismatches or nullability guards.
   - For lint errors: satisfy ESLint rules directly (**never bypass with `// eslint-disable`**).
4. **Re-run `pnpm verify`** and report the result only when green.
