---
name: doubt-interrogate
description: "Adversarial verification for high-stakes decisions, plans, diffs, and API/billing/filter changes: blind doubt, executed repro interrogation, uncertain decisions audit, and live data checks. Applies even when code/diffs are pasted inline."
---

# Doubt & Interrogate

Pick the mode matching the risk:

## Mode 1: Blind Doubt (Max 3 Cycles)
Pass only `ARTIFACT + CONTRACT` (strip your reasoning and claim) to a fresh `invoke_subagent(Model="pro")` or [second-opinion.mjs](../../scripts/second-opinion.mjs) (`--preset deep --effort medium`, or `--preset claude-deep` if `<= 16 KiB`). Report only unstated assumptions, edge cases, hidden coupling, and contract violations. Triage as `Contract misread -> Valid + actionable -> Valid trade-off -> Noise`. Stop on trivial findings, 3 cycles, or doubt theater (2 clean cycles).

## Mode 2: Executed Interrogation (`interrogate`)
- `invoke_subagent(Model="pro")` fresh adversary on the diff/plan with 1 rule: prove every finding by running a real command, failing test, or repro script (drop style preferences and speculation).
- Re-run every reported command yourself to verify before reporting.

## Mode 3: Uncertain Decisions Audit (`decisions`)
- Output ONLY choices from the current work where confidence is low or strong alternatives exist.

## Mode 4: Risky Changes (`risky-changes`)
For public API filters, billing, pricing, quotas, or defaults:
1. Verify material assumptions against authoritative sources.
2. Run 10–20+ realistic cases against representative data; save results to `docs/evals/YYYY-MM-DD-<focus>.md`.
3. Require explicit product-owner approval before shipping, and schedule a 24h read-only prod check.
