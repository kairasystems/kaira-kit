---
name: no-comments
description: "Strip comment bloat with kaira-comment-sicko, eliminate the workarounds behind them at root cause, and encode real constraints in code."
disable-model-invocation: true
---

# No Comments

Comments are often a fig leaf hiding a workaround. Delete the bloat and fix the code that needed an excuse.

## Steps

1. **Determine scope:** Use the caller's files/diff, or `git diff --merge-base main` plus `git ls-files --others --exclude-standard`.
2. **Spawn `kaira-comment-sicko`** in a fresh context with the scope. If isolated subagent execution is unavailable, report the audit as `BLOCKED` (naming the missing capability) rather than self-auditing.
3. **Audit its report:**
   - Reject any application-code edits or scope escapes.
   - Verify any `IMPORTANT` / `do not remove` keep or kill by tracing the symbol or `git log -S`.
   - Keep only the 5 valid exceptions (legal headers, proven external gotchas, `prettier-ignore` formatting comments, public API doc contracts, issue/RFC links). Any checker/linter suppression (`@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `eslint-disable`, `biome-ignore`, `oxlint-disable`, `# type: ignore`, `# noqa`) is `MUST KILL` unless backed by an active `CONSTRAINTS.md` exception with owner + expiry.
4. **Eliminate `MUST KILL` workarounds at root cause:**
   - Trivial fixes directly (delete dead paths, rename symbols, drop unused params, call real API).
   - Structural fixes cleanly (type narrowing, adapter wrapper, test name, or concise ADR for genuine persistence/platform contracts).
5. **Encode real constraints:** For legitimate `do not remove` / invariant comments, propose and (with approval) encode the cheapest type, runtime check, test, or lint rule, then delete the comment.
6. **Report:** Deletion count, workarounds fixed, constraints encoded, verified keeps, and open follow-ups.
