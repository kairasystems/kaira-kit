# Zero-Loss Compaction Protocol (`/compact`)

Use this protocol to keep marathon sessions sharp without auto-compact drift or lost invariants. `/compact` is a user-only slash command; the agent externalizes state and emits a pre-filled command for the user to run.

## When to Suggest `/compact`
- **Explore/Plan -> Build:** After `grill-domain`, `horizon-map` charting, or codebase survey, before the first production edit.
- **Debug -> Fix:** After `diagnose-loop` Phase 4 (root cause proven), before Phase 5 regression test and fix.
- **Multi-Slice Build:** Every 2–3 completed green vertical slices (right after tests pass and slice commits).
- **Build -> Review:** After `tdd-seams` + `simplify-work`, before `no-comments` / `two-axis-review`.
- **Context Safety Valve:** When `/context` reaches `60–70%` or after a massive log/file dump — always at the next green checkpoint.

## When NOT to Compact
- **Mid-edit or red tests:** Stabilize or commit WIP first; never compact half-applied refactors.
- **Bounded read-heavy lookup/audit:** Delegate to a fresh subagent (`flash` / `inherit`) so noise never enters main context.
- **Unrelated topic/feature:** Open a New Chat.
- **Compaction fatigue (`>= 3` compactions in one chat):** Externalize state to `docs/maps/` or `.agent-memory/handoff.md` and start a New Chat.

## 3-Step Zero-Loss Protocol
1. **Externalize first ("Disk beats Summary"):** Commit or clean git state; persist settled decisions in `GLOSSARY.md`, `docs/adr/`, `CONSTRAINTS.md`, or a plan/map file.
2. **Emit a pre-filled `/compact` block** using the 6-slot anchor schema below (pointers, never pasted file bodies):

```text
/compact Preserve ONLY:
1. Goal, locked decisions, user constraints, and explicit out-of-scope boundaries.
2. Exact file paths, symbol names, and artifact links (no pasted file bodies).
3. Exact test/build/repro commands and current pass/fail state.
4. Failed approaches/hypotheses NOT to retry (1 line each).
5. Active invariants and remaining ordered slices.
6. Next exact step and active skill.
Drop all raw command logs, file dumps, resolved stack traces, and exploratory Q&A.
Before editing, echo in 3 lines: current slice, target seam/files, and verification command.
Then continue immediately with: <next exact slice or phase>.
```

3. **Recover on drift:** If the post-compact 3-line echo drops any invariant or file path, tell the user to run `/rewind` before making edits.

## Cross-Harness / Teammate Handoff Template (`.agent-memory/handoff.md`)

Use this when switching harness, workspace, or teammate mid-phase. Record **state, not action replay**; link artifacts instead of pasting bodies; redact all secrets as `<REDACTED>`. Never commit `.agent-memory/`.

```markdown
# Session Handoff — `<repo>`

Updated: YYYY-MM-DDTHH:MMZ
> Verify branch, PR, issue, and test state against live code/git before acting.

1. **Goal & Out of Scope:** <1–2 lines + explicit exclusions>
2. **Current State:** `DONE | PARTIAL | NOT STARTED` — branch `<name>` @ `<sha>`, dirty/clean status, last passing/failing check command.
3. **Key Decisions & ADRs:** <links to docs/adr/, GLOSSARY.md, or locked choices>
4. **Traps & Dead Ends:** <1 line each: failed approaches NOT to retry and why>
5. **Relevant Files & Commands:** <file paths, key symbols, and exact verify/repro commands>
6. **Open Work:** <ordered remaining items with blockers/dependencies>
7. **First Action:** Read every listed file, verify claims against live code/git, then continue with <exact next step>.
```
