---
name: two-axis-review
description: "Run floor-guard.mjs plus parallel Standards and Spec fresh-context reviewers on a diff, reporting axes separately with Freq x Impact scores."
disable-model-invocation: true
---

# Two-Axis Review

A diff can pass Standards and fail Spec (or vice versa). Never merge or rerank findings across axes.

## Steps

1. **Pin fixed point:** Use the user's ref (branch, commit, tag) or default to `main`. Verify `git rev-parse <fixed-point>` resolves and that either `git diff --merge-base <fixed-point>` or `git ls-files --others --exclude-standard` is non-empty (plus `git log <fixed-point>..HEAD --oneline`).
2. **Run Floor Guard first** (default `<PLUGIN_ROOT>`: `~/.gemini/config/plugins/kaira-kit`, Windows PowerShell: `$env:USERPROFILE\.gemini\config\plugins\kaira-kit`):
   ```bash
   node "<PLUGIN_ROOT>/scripts/floor-guard.mjs" --base <fixed-point>
   ```
   Record exact output and exit code.
3. **Locate sources:**
   - **Standards:** Find `CODING_STANDARDS.md`, `CONTRIBUTING.md`, or repo style docs (if none exist, see [coding-standards-template.md](../../references/coding-standards-template.md)).
   - **Spec:** Find the originating spec/ticket (`docs/designs/*.md`, issue ref in commits, `.scratch/`, or ask user; if none, Spec axis reports `"No spec available"`).
4. **Spawn both reviewers in parallel (fresh contexts):**
   - `kaira-standards-reviewer`: pass both diff/untracked commands (`git diff --merge-base <fixed-point>` and `git ls-files --others --exclude-standard`), commit list, and standards file paths.
   - `kaira-spec-reviewer`: pass both diff/untracked commands, commit list, and spec path/contents.
   - **FFI / native bridge boundaries:** When the diff modifies FFI, `cdylib`, or host-engine bindings, require an end-to-end host-engine smoke verification result before passing Spec.
   - **Registry / schema load-time boundaries:** When the diff edits registries, loaders, or schemas, require executed load-time validation evidence (malformed fixture rejected at the load boundary + valid control passing) before passing Spec.
   - **Unavailable isolated reviewers:** Distinguish unavailable nested subagents from unavailable isolated reviewers. Dispatch directly when possible; if isolated review is impossible, report the independent review as `BLOCKED` (naming the missing capability) instead of self-grading.
   - *(Optional Axis 3 — Cross-Family Spot Check on high-risk PRs):* Run `cross-family-review` (`node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset diff --base <fixed-point>` on OpenAI Codex `gpt-6.2-sol` @ `medium`, or `--preset claude-fast` for small critical diffs <= 16 KiB) to catch Gemini blind spots.
5. **Report strictly separated:**
   - `## Floor Guard` (verdict + any violations)
   - `## Standards` (Axis 1 findings, `Freq X / Impact Y`)
   - `## Spec` (Axis 2 findings, `Freq X / Impact Y`)
   - `## Cross-Family` (only if optional Axis 3 ran)
   - Cap visible findings to the **top 5 per axis** ranked by `Freq x Impact` (retain all remaining findings internally and note `+N more available` if truncated).
   - When resolving findings, close each item with explicit triage: `Accept (<file/commit>)`, `Reject (<1-line reason>)`, or `Defer (<follow-up>)` — never vague "fixed".
   - End with a 1-line summary per axis.
