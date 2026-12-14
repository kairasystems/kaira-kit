---
name: diagnose-loop
description: "6-phase debugging loop (failing repro before theorizing) for bugs, test failures, crashes, flakes, and perf regressions. Applies even when traces or diffs are pasted inline."
---

# Diagnose Loop

**Hard rule:** Never read code to theorize before Phase 1 produces a fast, deterministic red command. Redact all secrets as `<REDACTED>`. State current phase (`Phase X/6`) and report failures matter-of-factly as `Fail (file:line) -> Cause -> Fix`.

## The 6 Gated Phases

1. **Phase 1 — Build a tight red loop (MANDATORY GATE):**
   Construct ONE fast, deterministic, agent-runnable command that goes red on the *exact* user symptom (failing test, curl, CLI fixture, headless browser, trace replay, or `git bisect run`). For recursive parser, unpacker, or AST/tree-walker bugs, lock a multi-target fixture covering both sibling and nested targets and assert the complete expected output (not just first-match success). Run it once and show the red output. If impossible, stop and tell the user what access/artifact is needed.
2. **Phase 2 — Reproduce + Minimise:**
   Shrink inputs, callers, and config one at a time until every remaining element is load-bearing. For flakes, raise the reproduction rate first (stress/loop).
3. **Phase 3 — Hypothesise:**
   Write 3-5 ranked, **falsifiable** hypotheses: *"If X is the cause, changing Y makes it disappear / Z makes it worse."*
4. **Phase 4 — Instrument:**
   Test one variable at a time. Tag every temporary debug log with `[DEBUG-xxxx]` for 1-grep cleanup. For perf regressions, establish a baseline measurement first and vet numbers before trusting them.
5. **Phase 5 — Fix + Regression Test:**
   Write the failing regression test at a **real** seam before fixing. If no real seam exists, flag that architectural gap explicitly. Apply the root-cause fix (never symptom guards) and re-run the original Phase 1 loop.
6. **Phase 6 — Cleanup:**
   Verify: original repro passes, regression test passes, zero `[DEBUG-` tags remain in `grep`, throwaway scripts removed, and winning hypothesis recorded in commit/PR message.

## Attack the Premise

If 2+ fixes sharing one assumption fail the same gate, stop, write the assumption down explicitly, and test the premise directly before writing another fix.
