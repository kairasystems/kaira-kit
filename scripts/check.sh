#!/bin/bash
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT" || exit 2

FAILED=()

run_check() {
  local label="$1"
  shift
  echo "==> $label"
  if ! "$@"; then
    FAILED+=("$label")
  fi
}

run_check "guard and runner test suite" node scripts/test-guards.mjs
run_check "routing evaluation suite" node scripts/eval-routing.mjs

if [ "${#FAILED[@]}" -gt 0 ]; then
  echo "Failed checks:"
  for item in "${FAILED[@]}"; do
    echo "- $item"
  done
  exit 1
fi

echo "All checks passed."
