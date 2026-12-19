---
name: diagnose-loop
description: "6-phase debugging loop (failing repro before theorizing) for bugs, test failures, crashes, flakes, and perf regressions. Applies even when traces or diffs are pasted inline."
---

# Diagnose Loop

**HARD GATE:** Produce a fast, deterministic red repro command BEFORE reading code to theorize. Redact secrets as `<REDACTED>`. Report `Phase X/6` and `Fail (file:line) -> Cause (or unknown) -> Fix`.

## 6 Gated Phases
1. **Phase 1 — Tight red repro (MANDATORY GATE):** Construct 1 fast, deterministic command reproducing the exact user symptom (test, curl, CLI fixture, headless browser, or `git bisect run`). For recursive parser/unpacker/AST bugs, apply [boundary-gates.md](../../references/boundary-gates.md). Run once and show red output; if impossible, stop and request the exact missing access/artifact.
2. **Phase 2 — Reproduce + Minimize:** Shrink inputs, callers, and config one at a time until every element is load-bearing. For flakes, raise reproduction rate first via stress loop.
3. **Phase 3 — Hypothesize:** Rank 1+ falsifiable hypotheses (`If X is the cause, changing Y clears it / Z worsens it`). Add alternatives only when genuinely plausible.
4. **Phase 4 — Instrument:** Test 1 variable at a time; tag temporary logs `[DEBUG-xxxx]`. For perf regressions, establish and vet a baseline first.
   - *Checkpoint:* If Phases 1–4 produced heavy log/trace noise, emit a pre-filled `/compact` block ([compaction-protocol.md](../../references/compaction-protocol.md)) preserving repro command, proven root cause, and dead ends before Phase 5.
5. **Phase 5 — Fix + Regression Test:** Write a failing regression test at a real seam first (flag architectural gap if none exists), apply the root-cause fix, and re-run the Phase 1 repro.
6. **Phase 6 — Cleanup:** Verify original repro passes, regression test passes, zero `[DEBUG-` matches in `git grep`, throwaway scripts removed, and winning hypothesis noted in commit/PR summary.

## Attack the Premise (Escalation Gate)
After 2 failed fixes sharing one assumption, stop, write the assumption explicitly, and test the premise directly before writing another fix.
