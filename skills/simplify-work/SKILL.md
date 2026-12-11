---
name: simplify-work
description: "Consolidate multi-step branch work after green tests: remove dead code, flatten intermediate scaffolding, guard shared reuse, fix shortcuts properly, and verify with floor-guard.mjs."
disable-model-invocation: true
---

# Simplify Work

Code that made sense halfway through a multi-step build often does not anymore. Consolidate and delete before review — never churn already-clean code.

## Preconditions & Boundaries

- **Green first:** Run only when tests and checks are already passing (fix red code via `diagnose-loop` or `tdd-seams` first).
- **Branch-only edit boundary:** Read modified/added files in full for context, but edit or delete **only** code introduced or touched by the current branch (plus dead code explicitly orphaned by it). Log unrelated legacy debt as a 1-line follow-up instead of drive-by refactoring.
- **ADR & seam guard:** Check `docs/adr/`, `GLOSSARY.md`, and public seams/exports before removing an abstraction or fallback; never silently break an intentional contract.
- **No-op exit is valid:** If the diff is already minimal and clean, make zero edits and report `"Nothing worth simplifying"`.

## Steps

1. **Pin scope & baseline:**
   - Resolve base ref (caller's ref or default `main`) via `git rev-parse --verify <base>`.
   - Capture baseline `git diff --merge-base <base> --stat`, `git status --short`, `git ls-files --others --exclude-standard`, and `git log <base>..HEAD --oneline` (commit history exposes superseded attempts).
   - Read every modified or added file in full context.
   - **Fresh-context audit (large diffs):** If the branch touches more than 3–5 files, spawn a read-only `research` subagent with the diff and untracked file list to produce an unbiased cut-list before editing.

2. **Audit across five lenses:**
   - **Missed simplicity:** Flatten scaffolding, flags, shallow pass-through wrappers, or multi-step branches from intermediate states (deletion test: if deleting it makes complexity vanish, delete it).
   - **Guarded shared reuse:** Extract a shared helper **only** when (a) duplicated logic encodes the same domain invariant (changes for the same reason), (b) call sites become simpler with no new boolean/mode flags, and (c) net diff and indirection shrink. Otherwise keep the duplication.
   - **Dead code:** Delete unused imports, unreferenced helpers/variables, unreachable branches, and stale exports or config keys orphaned by this branch.
   - **Leftovers from previous attempts:** Remove temporary fixtures, fallback shims, superseded files, diagnostic logs, and orphaned scratch comments on deleted/changed code (leave deep 5-exception comment audits to `/no-comments`).
   - **Shortcuts done properly:**
     - *Pure simplification:* Behavior-preserving; existing seam tests must remain green untouched.
     - *Shortcut fix* (brittle regex/heuristic, missing boundary validation, silent fallback, skipped error path): write or strengthen a failing seam test proving the shortcut breaks before applying the root-cause fix. Pause and confirm with the user if the fix changes a public seam or ADR.

3. **Apply incrementally & verify mechanically:**
   - Apply edits in small verifiable batches (1. dead code & leftovers -> verify, 2. flatten scaffolding / guarded reuse -> verify, 3. proper shortcut fixes -> verify). Prefer deleting code over adding layers.
   - Re-run the full relevant test suite, typechecks, and linters.
   - Run Floor Guard (default `<PLUGIN_ROOT>`: `~/.gemini/config/plugins/kaira-kit`, Windows PowerShell: `$env:USERPROFILE\.gemini\config\plugins\kaira-kit`):
     ```bash
     node "<PLUGIN_ROOT>/scripts/floor-guard.mjs" --base <base>
     ```
   - Compare post-edit `git diff --merge-base <base> --stat` against baseline; if net lines or file count increased, justify the exact shortcut fix that required it.

4. **Report:**
   - Summarize: (a) simplifications applied, (b) guarded reuse extracted, (c) dead code & leftovers removed, (d) shortcuts fixed properly (with seam tests added), (e) baseline vs. final `git diff --stat` delta, and (f) exact verification + `floor-guard.mjs` results.
