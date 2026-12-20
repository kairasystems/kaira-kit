---
name: drift-report
description: "Run a read-only forward and reverse audit comparing docs, ADRs, GLOSSARY.md, and README.md against HEAD with paired path:line citations."
disable-model-invocation: true
---

# Drift Report

Read-only audit catching divergence between checked-in documentation/contracts and live code at `HEAD`. Produces no edits unless explicitly requested afterward.

## Scope Discovery
Inventory checked-in prose contracts present in the repo:
- `docs/designs/*.md`, `docs/adr/*.md`, `GLOSSARY.md` / `GLOSSARY-MAP.md`, `CONSTRAINTS.md`, `README.md`, and `docs/*.md`.
- Note git shallow-clone boundary if history is truncated (`git rev-parse --is-shallow-repository`); mark historical intent `"can't tell"` rather than guessing.

## Two-Pass Procedure
1. **Forward pass (Doc -> Code):** For every concrete claim (file path, flag, command, script count, assertion count, config key, invariant, API route, schema field, or ADR decision), verify against `HEAD` files or command output.
2. **Reverse pass (Code -> Doc):** Scan public CLI flags, scripts, exported contracts, skills/agents, and recent git changes (`git log -n 20 --oneline`) for material capabilities or changed behavior missing from or contradicting the docs.
3. **Evidence gate:** Every finding MUST pair both citations:
   - `Design: <doc-path>:<line>`
   - `Code: <code-path>:<line>` (or executed command + exit code for counts/CLI flags)
   - Never flag proposed future items in explicitly marked `Create` / `Roadmap` / `Planned` sections as broken references.

## 3-Way Classification
- **`contradicts-code`** *(Blocker/High)*: Doc claims X while `HEAD` behaves as Y.
- **`stale-count-or-ref`** *(Medium)*: Broken path, renamed symbol, outdated script/test count, or removed flag.
- **`undocumented-change`** *(Low/Info)*: Live behavior or public surface changed with no matching doc/ADR update.

## Output
Write or print a concise report (if requested to persist, save under `docs/plans/YYYY-MM-DD-drift-report.md` — keep canonical `docs/` dirs clean):
- Summary table: counts per class + exact `HEAD` SHA + shallow-clone note.
- Top findings sorted by severity, each with paired `Design:` + `Code:` citations and minimal fix (`update doc` vs `fix code` vs `supersede ADR`).
- **Hard Rule:** Zero silent edits during the audit; cite only paths/URLs opened this session (else `UNVERIFIED`).
