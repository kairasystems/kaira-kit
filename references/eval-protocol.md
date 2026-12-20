# Blind A/B Eval Protocol (Disclosed Reference)

Use when evaluating changes to skills, prompts, agents, or routing rules. Run [eval-score.mjs](../scripts/eval-score.mjs) for offline fixture scoring and `inputs_sha256` stale-result checks.

## 1. Dual-Order Blind A/B Design
- **Pair arms:** Compare `baseline` (skill-off or previous commit) vs `candidate` (skill-on or 1 isolated edit) on identical frozen tasks.
- **Dual-order swap:** Judge every decisive pair twice (`(A, B)` and `(B, A)` with deterministic SHA-256 label permutation) to neutralize position bias. Keep only order-consistent wins; discard order-flipped ties.
- **Control pairs:** Include at least 2 control cases where the rule should NOT trigger or change behavior (catches over-eager prose and regressions).
- **Slice extraction:** Wrap evaluated output regions with `<!-- judge:begin -->` / `<!-- judge:end -->` so judges inspect only the deliverable, never harness chatter.

## 2. Leak Scan & Set-Aside
- Scan deliverables for identifying markers (skill names, timestamps, harness flags, model names, absolute user paths) before judging.
- Quarantine any leaked pair into a separate set-aside list; never score leaked outputs inside the headline win rate.

## 3. Transcript & Evidence Hygiene
- **Read-request ≠ completed read:** Audit traces to confirm files claimed read actually completed with non-error output (distinguish opened files from always-on system-prompt text).
- **No rubric leaks:** Strip grading rubrics from the worker sandbox.
- **Record provenance:** Pin `inputs_sha256`, model ID, effort, and CLI version in `docs/evals/YYYY-MM-DD-<focus>.md`. Label older-hash results `"stale (from earlier version)"`.
- **Never coerce missing grades:** Report `n_ungraded: null` when grading did not run, never `0`. Note `eval-score.mjs` `ok: true` validates integrity only (fresh hash, `0` parse errors, `0` unsupported blockers) — compare `clean_recall`/`flawed_recall` directly against baseline.

## 4. Statistical Decision Gates (Comparative, Not Zero-Blocker)
- **Exact sign test:** Require `>= 6` decisive non-tied pairs; target two-sided exact sign-test `p < 0.05` (e.g., `6/6` -> `p = 0.031`, `7/8` -> `p = 0.070` = inconclusive).
- **Wilson CI:** Report proportion + Wilson 95% confidence interval alongside raw `wins/losses/ties` — never bare percentages on small `n`.
- **Comparative bar:** Judge candidates *against baseline* (avoid absolute 0-blocker gates that hide real gains or reward empty safe replies).
- **Confounded edits:** If 2+ levers changed together, mark the result `"confounded"` and do not promote a single-cause lesson.
