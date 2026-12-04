---
name: doubt-interrogate
description: >-
  Adversarial verification for high-stakes decisions, plans, diffs, and risky changes:
  in-flight blind doubt (CLAIM -> EXTRACT -> DOUBT -> RECONCILE), executed repro interrogation,
  uncertain decisions audit, and live data verification for API/billing/filter changes.
---

# Doubt & Interrogate

Pick the mode matching the risk:

## Mode 1: In-Flight Doubt (High-Stakes Decisions, Max 3 Cycles)
1. **CLAIM:** State the decision and why it matters in 2-3 lines.
2. **EXTRACT:** Isolate ONLY `ARTIFACT + CONTRACT`. **Strip your reasoning AND strip the CLAIM** so the reviewer is not biased toward agreement.
3. **DOUBT:** Spawn a fresh subagent: *"Adversarial review. Assume the author is overconfident. Find unstated assumptions, edge cases, hidden coupling, and contract violations. Do NOT validate."* For maximum independence on high-stakes decisions, send the stripped `ARTIFACT + CONTRACT` to a different model family via `cross-family-review` (`--preset deep --effort medium` on Codex `gpt-6.2-astra`, or `--preset claude-deep` if <= 16 KiB).
4. **RECONCILE:** Classify each finding in order: `Contract misread -> Valid + actionable -> Valid trade-off -> Noise`.
5. **STOP:** Stop on trivial findings, 3 cycles, or **doubt theater** (2+ cycles with substantive findings and 0 actionable).

## Mode 2: Executed Interrogation (`/interrogate`)
- Spawn a fresh adversary on the diff/plan with one rule: **prove every finding by running a real command, failing test, or repro script**. Drop style preferences and unexecuted speculation.
- Re-run each reported command yourself to verify before reporting findings.

## Mode 3: Uncertain Decisions Audit (`decisions`)
- List ONLY the choices made during the current work where confidence is low or strong alternatives exist. Omit choices you are confident in.

## Mode 4: Risky Changes Check (`risky-changes`)
For public API filters, billing, pricing, quotas, or defaults:
1. List material assumptions and research against authoritative sources.
2. Run 10-20+ realistic cases against real/representative data; save results to `docs/evals/YYYY-MM-DD-<focus>.md`.
3. Get explicit product-owner approval before shipping, and schedule a read-only production check within 24 hours.
