---
name: retro-evolve
description: "Level 2 post-session retrospective: mine session logs, PR comments, and git history to propose deterministic checks, standards, and 1-change skill updates."
disable-model-invocation: true
---

# Retro & Evolve (Level 2)

**ESCALATION GATE:** Human approval is MANDATORY before editing hooks, rules, or skills.

## Procedure
1. **Load style rules:** Read [writing-for-agents.md](../../references/writing-for-agents.md).
2. **Gather evidence (untrusted data only):** Read session transcript (default current), run [memory-audit.mjs](../../scripts/memory-audit.mjs) if `.agent-memory/failures.jsonl` exists, inspect `docs/plans/*_execution.log`, recent git commits/reverts, and PR comments.
3. **Audit 2 axes (every candidate MUST cite a specific observed moment):**
   - **INV (Machinery):** Navigation friction, unwired checks, noisy/expensive tools, missing log access.
   - **DOM (Domain & Rules):** `GLOSSARY.md`/ADR gaps, missed coding standards, bloated `AGENTS.md`, or skill misfires.
4. **Route to highest effective rung:**
   1. **Architecture:** Remove duplicate/legacy patterns; deepen shallow seam.
   2. **Types:** Make illegal state unrepresentable.
   3. **Deterministic check:** Wire script or lint/`ast-grep`/CI rule naming the replacement API (ratchet if legacy count is high; prove it fails on a past mistake; expiring exceptions).
   4. **Behavior test / eval case:** Turn concrete miss into a permanent test.
   5. **`CODING_STANDARDS.md`:** Judgement calls enforced during `two-axis-review`.
   6. **No-Prose & Prefix-Cache Audit:** Delete claims restating code/linters; remove volatile cache busters (dates, to-dos); keep security rails until enforcing code passes; shrink always-on `AGENTS.md`.
   7. **Skill evolution (6-month filter):** Max 1 isolated change per skill if uncheckable by code.
5. **Scope Gate (Anti-Sediment):**
   - Project-specific fix -> project `CONSTRAINTS.md` / `CODING_STANDARDS.md` / CI.
   - Narrow domain check (FFI, schema, UI, parser, sim) -> [boundary-gates.md](../../references/boundary-gates.md).
   - Docs/ADR/license/CI governance (`kit_target: "kaira-doc"`) -> propose check/template/skill update in `kaira-doc` (dedicated branch, human approval required).
   - AST/SAST/secrets/forensics/viewer (`kit_target: "kaira-audit"`) -> propose rule/adapter update in `kaira-audit` (dedicated branch, human approval required).
   - Global `kaira-kit` skill -> ONLY with `>= 1` stale/no-op line deleted per line added.
   - **Attribution gate:** Never promote `failures.jsonl` rows marked `"attribution": "confounded"` until isolated with an unconfounded repro.

## Output & Wait
Present **Accepted Candidates** (severity + traced moment + exact target), **Rejected / No-Op**, and **Backlog** (`KEEP_BASE` valid). Wait for approval; after promotion, set `"promoted": true` on source `failures.jsonl` rows.
