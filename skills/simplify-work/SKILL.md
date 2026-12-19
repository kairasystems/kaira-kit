---
name: simplify-work
description: "Consolidate multi-step branch work after green tests: remove dead code, flatten intermediate scaffolding, guard shared reuse, fix shortcuts properly, and verify with floor-guard.mjs."
disable-model-invocation: true
---

# Simplify Work

## Preconditions & Boundaries
- **Green first:** Run only when tests and checks pass (route red code to [diagnose-loop](../diagnose-loop/SKILL.md) or [tdd-seams](../tdd-seams/SKILL.md) first).
- **Branch-only edit boundary:** Read touched files in full, but edit/delete ONLY code introduced or touched by the current branch (plus dead code orphaned by it). Log unrelated legacy debt as a 1-line follow-up.
- **Contract guard:** Check `docs/adr/`, `GLOSSARY.md`, and public exports before removing abstractions or fallbacks.
- **No-op exit:** If the diff is already minimal, make zero edits and report `"Nothing worth simplifying"`.

## Procedure
1. **Pin baseline:** Resolve `<base>` (default `main`) via `git rev-parse --verify <base>`. Capture `git diff --merge-base <base> --stat`, `git status --short`, `git ls-files --others --exclude-standard`, and `git log <base>..HEAD --oneline`.
   - When the diff is large enough to bias review, `invoke_subagent(TypeName="research", Model="flash")` with the diff and untracked list for an unbiased cut-list before editing.
2. **Audit across 5 lenses:**
   - **Missed simplicity:** Flatten intermediate scaffolding, mode flags, and shallow pass-through wrappers.
   - **Guarded reuse:** Extract a shared helper ONLY when (a) copies encode the same domain invariant, (b) call sites simplify without new mode flags, and (c) net indirection shrinks.
   - **Dead code:** Delete unused imports, helpers, unreachable branches, and orphaned exports/config keys.
   - **Attempt leftovers:** Remove temp fixtures, fallback shims, superseded files, and debug logs (leave deep comment audits to [no-comments](../no-comments/SKILL.md)).
   - **Shortcuts fixed properly:** Pure simplifications keep seam tests green untouched. Shortcut fixes (brittle heuristics, missing validation, silent fallbacks) add a failing seam test first; escalate ONLY if changing a public seam or ADR.
3. **Apply & verify:** Group edits logically (batch dead code, flattening, and shortcut fixes; run separate checks per batch only on larger diffs). Run full relevant tests, typechecks, linters, and [floor-guard.mjs](../../scripts/floor-guard.mjs) (`--base <base>`). Compare final `git diff --merge-base <base> --stat` to baseline and justify any net growth via the exact shortcut fix.

## Output
Summarize: simplifications, guarded reuse, dead code removed, shortcut fixes + seam tests, `diff --stat` delta, and exact check + `floor-guard.mjs` results.
