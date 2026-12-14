---
name: no-comments
description: "Strip comment bloat with kaira-comment-sicko, eliminate the workarounds behind them at root cause, and encode real constraints in code."
disable-model-invocation: true
---

# No Comments

## Scope
Use caller's files/diff; otherwise `git diff --merge-base main` + `git ls-files --others --exclude-standard`.

## Procedure
1. **Audit (fresh context):** `invoke_subagent(TypeName="kaira-comment-sicko", Model="inherit")` with exact scope.
   - `IF` isolated subagent unavailable -> stop and report `BLOCKED (missing isolated subagent)`.
2. **Verify report** against [kaira-comment-sicko.md](../../agents/kaira-comment-sicko.md) (single source of truth for the 5 keep exceptions and checker suppression rules):
   - Reject application-code edits or scope escapes.
   - Trace every `IMPORTANT` / `do not remove` symbol via nearby code and `git log -S` before keeping or deleting.
3. **Fix `MUST KILL` workarounds at root cause:**
   - Apply trivial/internal fixes autonomously (delete dead paths, rename symbols, narrow types, add adapter/test).
   - Escalate to the user ONLY if the fix alters a public contract or requires a new ADR.
4. **Encode kept invariants:** Replace legitimate invariant comments with the cheapest type, runtime check, test, or lint rule, then delete the comment.

## Output
Counts (`deleted`, `workarounds_fixed`, `constraints_encoded`, `verified_keeps`) + open follow-ups.
