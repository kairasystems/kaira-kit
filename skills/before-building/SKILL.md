---
name: before-building
description: "Instant gut-check (1-3 consequential choices, zero tools) or 4x4 open-question taste extraction before starting any build."
disable-model-invocation: true
---

# Before Building

Surface high-leverage choices *before* reading files or writing code.

## Mode A: Instant Gut Check (Default)

- **Hard constraint:** Respond IMMEDIATELY with **ZERO tool calls and ZERO file reads**. Base your answer solely on what the user just said.
- List the **1-3 truly consequential choices** hidden in their idea (fewer is better):
  - Classics: one-off vs. reusable module, inline vs. new abstraction, data/migration contract, surface polarity/design tokens (lock `DESIGN.md`/ADR before multi-page UI builds), biggest thing it could break.
- For each: state the options in a few words + your gut recommendation.
- Skip anything minor, then stop and wait for the user's answers.

## Mode B: `4x4` Taste Extraction

Use when the user asks for `4x4` or deep taste/product extraction (2-3 minutes total):

1. **Zero tools, zero options:** Do NOT read files, do NOT give recommendations, options, or hints. Pure user judgment.
2. Run **4 rounds x 4 short open questions**, one set at a time (stop and wait after each set):
   - **Set 1/4 · Product** (who it's for, behavior, UI/UX, scope)
   - **Set 2/4 · Software design** (architecture, data shape, boundaries, what to reuse/delete)
   - **Set 3/4 · Practical** (execution order, rollout, what ships first)
   - **Set 4/4 · Edge cases** (4 likeliest ways this breaks or surprises users)
3. Format strictly as `## Set X/4 · <Title>` followed by numbered 1-sentence questions. No intro or outro.
4. Adapt later sets from earlier answers. After Set 4, output a concise step-by-step execution plan in chat and wait for "go".
