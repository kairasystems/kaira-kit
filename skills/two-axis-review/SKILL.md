---
name: two-axis-review
description: "Run floor-guard.mjs plus parallel Standards and Spec fresh-context reviewers on a diff, reporting axes separately with Freq x Impact scores."
disable-model-invocation: true
---

# Two-Axis Review

**HARD GATE:** Never merge or rerank findings across axes.

## Procedure
1. **Pin ref:** Verify `git rev-parse <fixed-point>` (default `main`) and non-empty `git diff --merge-base <fixed-point>` or `git ls-files --others --exclude-standard` (plus `git log <fixed-point>..HEAD --oneline`).
2. **Run Floor Guard first:** Execute [floor-guard.mjs](../../scripts/floor-guard.mjs) (`--base <fixed-point>`); record exact output and exit code.
3. **Locate sources:**
   - **Standards:** `CODING_STANDARDS.md`, `CONTRIBUTING.md`, or repo style docs (else [coding-standards-template.md](../../references/coding-standards-template.md)).
   - **Spec:** Originating spec/ticket (`docs/designs/*.md`, issue ref in commits, `.scratch/`, or ask user; else `"No spec available"`).
4. **Input Preflight & Verification:** Before dispatching reviewers, inventory every target diff/file path, standards doc, spec path, and attachment (`text`/`image`/`attachment`). Verify readability on disk, halt immediately with an actionable error if any required input is absent or unreadable, and record a 1-line preflight summary at the top of the review output.
5. **Spawn reviewers in parallel (`Model="inherit"`):**
   - `invoke_subagent(TypeName="kaira-standards-reviewer")`: pass diff/untracked commands, commit list, and standards paths.
   - `invoke_subagent(TypeName="kaira-spec-reviewer")`: pass diff/untracked commands, commit list, and spec path/contents.
   - If the diff touches FFI/native bridges or registries/loaders/schemas, enforce the executed evidence gates in [boundary-gates.md](../../references/boundary-gates.md) before passing Spec.
   - `IF` isolated review is unavailable -> report `BLOCKED (missing isolated reviewer)` instead of self-grading.
   - *Optional Axis 3 (high-risk PRs):* Run [second-opinion.mjs](../../scripts/second-opinion.mjs) (`--preset diff --base <fixed-point>`, or `--preset claude-fast` if `<= 16 KiB`).

## Output
Strictly separated sections: 1-line `Preflight:` summary, then `## Floor Guard`, `## Standards`, `## Spec`, optional `## Cross-Family`.
- Cap visible findings to top 5 per axis by `Freq x Impact` (`+N more` retained).
- Apply [review-resolution.md](../../references/review-resolution.md): `Reviewer Status` table (`not run` ≠ clean), 4-way triage (`PROPOSE FIX | CONTEST | ESCALATE | DECLINE`), `>50%` reject re-read, and `Settled/Fixed/Churn`.
- End with a 1-line summary per axis.
