---
name: cross-family-review
description: "Read-only cross-family second-opinion reviews via second-opinion.mjs (OpenAI Codex presets or 16 KiB-capped Antigravity Claude)."
disable-model-invocation: true
---

# Cross-Family Review

Always invoke [second-opinion.mjs](../../scripts/second-opinion.mjs) (read-only, `--ignore-user-config --ephemeral`, blocks `ultra`, enforces `16 KiB` Claude cap).

## Preset Discovery (Single Source of Truth)
- Run `node "<path-to-kaira-kit>/scripts/second-opinion.mjs" --help` for current presets, models, and flags.
- Run `--dry-run` before spending quota on deep or Claude calls to verify resolved model, effort, payload bytes, and `preflight` input inventory (halt on missing/unreadable inputs).

## Escalation Ladder (Cheapest Signal First)
- `triage`: ultra-cheap bulk read-only sanity checks.
- `fast`: small diffs or `--uncommitted` working-tree checks.
- `diff` *(default)*: everyday branch/PR diff review (`--base main`).
- `deep`: hard bugs, concurrency, architecture critique (prefer `--effort medium` before `high`).
- `visual`: UI/screenshot QA (`--image <png>`); apply the UI checklist in [boundary-gates.md](../../references/boundary-gates.md).
- `claude-fast` / `claude-deep` / `claude-opus`: surgical critical contracts/diffs (`<= 16 KiB` only; `claude-opus` rare tie-breaker).

## Hard Rules
- **No `--effort ultra`:** Blocked by default to prevent runaway sub-delegation quota burn.
- **Surgical Claude payloads:** Extract ONLY the contract + target file/diff (`<= 16 KiB`); use Codex `diff` for large diffs.
- **Read-only reconciliation:** Never edit from second-opinion calls (`agy` enforces read-only isolation via `--sandbox --disable-slash-commands --settings '{"permissions":{"deny":["write_file(*)","edit_file(*)","command(*)"]}}'` — empirically verified on `agy 1.4.12`, where `--sandbox` alone did not block writes and `--disable-slash-commands` disables `--mode plan`). Reconcile via [review-resolution.md](../../references/review-resolution.md) (neutral brief, agreement ≠ proof, verify fixes in primary session).
