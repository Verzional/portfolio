#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

ARGS=()
if [[ "${1:-}" == "--skeleton" ]]; then
  shift
  ARGS=(--compress -o repomix-output.compressed.md "$@")
else
  ARGS=("$@")
fi

if command -v repomix >/dev/null 2>&1; then
  exec repomix ${ARGS[@]+"${ARGS[@]}"}
elif command -v pnpm >/dev/null 2>&1; then
  exec pnpm dlx repomix ${ARGS[@]+"${ARGS[@]}"}
else
  exec npx --yes repomix ${ARGS[@]+"${ARGS[@]}"}
fi
