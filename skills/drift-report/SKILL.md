---
name: drift-report
description: "Run a read-only forward and reverse audit comparing docs, ADRs, GLOSSARY.md, and README.md against HEAD with paired path:line citations."
disable-model-invocation: true
---

# Drift Report

Read-only audit catching divergence between checked-in documentation/contracts and live code at `HEAD`. Produces zero edits unless explicitly requested afterward.

## Scope Discovery
- **Doc contracts:** `docs/designs/*.md`, `docs/adr/*.md`, `GLOSSARY.md` / `GLOSSARY-MAP.md`, `CONSTRAINTS.md`, `README.md`, and `docs/*.md` / `docs/explanation/*.md` (exclude ephemeral `docs/plans/` and prior drift reports).
- **Live surface:** Scripts, CLI flags, exported contracts, `hooks.json`, `plugin.json`/`package.json`, `skills/*/SKILL.md` (checked both as live surface and doc contract), `agents/*.md`, and `git log -n 20 --oneline`.
- If `git rev-parse --is-shallow-repository` is `true`, mark historical intent `"can't tell"` and recommend `human decision` rather than guessing `update doc` vs `fix code`.

## Two-Pass Procedure
1. **Forward pass (Doc -> Code):** Verify every concrete claim (path, flag, command, count, config key, invariant, API route, schema field, ADR decision) against `HEAD` files or command output.
2. **Reverse pass (Code -> Doc):** Check live surface items and recent commits for material behavior missing from or contradicting the docs.
3. **Evidence gate:** Pair citations for every confirmed finding:
   - `Design: <doc-path>:<line>` (or `Design: none (searched: <glob/cmd>)` for `undocumented-change`)
   - `Code: <code-path>:<line>` (or `Code: missing (<cmd> + exit code)` for broken refs/removed symbols)
   - Exempt explicitly marked `Create` / `Roadmap` / `Planned` items from broken-ref flags.

## 3-Way Classification
- **`contradicts-code`** *(`Blocker` if broken safety/runtime contract, else `High`)*: Doc claims X while `HEAD` behaves as Y.
- **`stale-count-or-ref`** *(`Medium`)*: Broken path, renamed symbol, outdated script/test count, or removed flag.
- **`undocumented-change`** *(`Low`/`Info`)*: Live behavior changed with no matching doc/ADR update.

## Output
Print a concise report (write to `docs/plans/YYYY-MM-DD-drift-report.md` only if requested):
- Summary table: counts per class + exact `HEAD` SHA + shallow-clone note.
- Top 15 confirmed findings sorted by severity (`+N more` noted if truncated), each with paired `Design:` + `Code:` citations and minimal fix (`update doc` | `fix code` | `supersede ADR` | `human decision`).
- Separate `UNVERIFIED` section for paths/URLs not opened this session (excluded from confirmed finding counts).
