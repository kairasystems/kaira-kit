---
name: before-building
description: "Instant gut-check (1-3 consequential choices, zero tools) or 4x4 open-question taste extraction before starting any build."
disable-model-invocation: true
---

# Before Building

**HARD GATE:** `ALLOWED_TOOLS: none`. Respond immediately from the user's prompt alone.

## Mode A: Instant Gut Check (Default)
- Surface **0–3 irreversible or high-leverage choices** hidden in the request (if already clean, say so and confirm start):
  - Reusability boundary, inline vs. abstraction, data/migration contract, biggest blast radius.
  - If multi-page UI, apply the UI token lock check from [boundary-gates.md](../../references/boundary-gates.md).
- For each choice: state short options + your recommendation.
- Omit reversible implementation trivia. Stop and wait for the user's picks.

## Mode B: `4x4` Taste Extraction
Trigger when the user requests `4x4` or pure taste/product extraction:
- `OUTPUT_ONLY`: `## Set X/4 · <Title>` followed by 4 numbered 1-sentence open questions. Omit intro, outro, options, and recommendations.
- Run one set per turn and stop to wait:
  1. `Set 1/4 · Product` (audience, behavior, UX, scope)
  2. `Set 2/4 · Software design` (architecture, data shape, boundaries, reuse/delete)
  3. `Set 3/4 · Practical` (execution order, rollout, what ships first)
  4. `Set 4/4 · Edge cases` (4 likeliest failure or surprise modes)
- Adapt each set from prior answers. After Set 4, output a concise step-by-step execution plan (flagging any ADR/scope contradiction) and wait for `go`. Do not ask meta questions (how to measure/what to test first).

## Mode C: Prompt Sharpener (`sharpen`)
Rewrite the user's draft prompt deeper (not bigger) using 4 checks:
1. What a top practitioner would do unasked (invariants, edge cases, deletions).
2. Rawest source material to pass (diff, log, trace, schema — not summaries).
3. Specific local tools/commands to invoke instead of prose guessing.
4. External verifier other than either model (test, script, live check, binary `DONE_WHEN`).
Output the tightened prompt ready to copy/run, plus 1 line on what changed.
