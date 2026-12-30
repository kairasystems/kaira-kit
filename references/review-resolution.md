# Review Resolution & Convergence Protocol

Disclosed reference for multi-reviewer and cross-family triage ([two-axis-review](../skills/two-axis-review/SKILL.md), [cross-family-review](../skills/cross-family-review/SKILL.md)), using [floor-guard.mjs](../scripts/floor-guard.mjs), `kaira-standards-reviewer` (Axis 1), `kaira-spec-reviewer` (Axis 2), and [second-opinion.mjs](../scripts/second-opinion.mjs) (Axis 3).

## 1. Neutral Brief & Reviewer Status Accounting
- **Non-steering brief:** Pass only `ARTIFACT + CONTRACT` (+ commands/paths). Never hint suspected bugs, never cross-leak outputs between axes, and do not spawn duplicate in-flight reviews for the same diff.
- **Active-scope boundary:** Drop leaked findings whose paths fall in read-only context files outside the active review scope.
- **Agreement is not proof:** Multiple models agreeing can share training blind spots. Verify findings against live code or executed commands.
- **Reviewer Status table (`not run` / `failed` / `blocked` ≠ clean):**
  | Reviewer | Status | Findings | Dropped |
  |---|---|---|---|
  | `floor-guard.mjs` | `completed` \| `failed` \| `blocked` \| `not run` | `<n>` | `0` |
  | `kaira-standards-reviewer` | `completed` \| `failed` \| `blocked` \| `not run` | `<n>` | `<n>` |
  | `kaira-spec-reviewer` | `completed` \| `failed` \| `blocked` \| `not run` | `<n>` | `<n>` |
  | `second-opinion.mjs` | `completed` \| `failed` \| `blocked` \| `not run` | `<n>` | `<n>` |
  *(Where `Dropped` = count of deduplicated + `CONTEST`/`DECLINE` items.)*
- **Missing severity = blocker:** Treat any verified defect lacking a severity label as a blocker until triaged explicitly.
- **Contradiction-audit write halt:** When two specs/sources contradict each other, make 0 edits to conflicting code/spec files until resolved by direct evidence or human `ESCALATE`.

## 2. 4-Way Finding Triage & Roles
The author/coordinator triages findings and applies authorized `PROPOSE FIX` patches; the re-auditor (or human) accepts `CONTEST`/`DECLINE` closures and marks items `Settled`. Cite checkable `file:line` or command output for every decision:
- **`PROPOSE FIX`:** Valid + actionable defect, contract break, or real risk; apply minimal root-cause fix.
- **`CONTEST`:** Refute with direct `file:line` or executed-command evidence. **Non-contestable:** deterministic tool/CLI errors (`floor-guard`, compiler, test failures) and zero-context comprehension gaps (unable to paraphrase a contract).
- **`ESCALATE`:** Irreversible contract, product/UX trade-off, ADR conflict, or ambiguous spec belonging to the human owner.
- **`DECLINE`:** Out of scope, taste preference, or background/stylistic bloat. Fix unparaphrasable contracts with minimal inline edits; `DECLINE` stylistic prose expansion.

## 3. Anti-Bias & Convergence Rules
- **`>50%` reject re-read:** If `CONTEST + DECLINE` exceeds 50% of triaged findings (excluding non-contestable tool errors), pause and re-read the diff/spec from scratch before closing.
- **Bounded loop:** One `cycle` = review -> triage -> fix -> re-audit. Cap at `max 1` re-audit per axis for routine diffs (small single-area changes) and `max 3` total cycles for high-stakes diffs; any item still open at cap -> `ESCALATE`.
- **Tracking states:**
  - **`Fixed`:** Authorized patch applied and verified by command output *after last edit*.
  - **`Settled`:** Closed (`Fixed` confirmed, or `CONTEST`/`DECLINE` accepted) **only** when zero unresolved non-contestable blockers remain (otherwise leave unresolved and list remaining blockers).
  - **`Escalated`:** Open, awaiting human decision.
  - **`Churn`:** Reopened twice without new evidence -> stop looping and move to `Escalated`.
- **Mutation probe for subtle tests:** For committed changes, use a throwaway `git archive HEAD | tar -x` copy; for uncommitted changes, copy the working tree (or apply staged + unstaged + relevant untracked files onto a detached worktree) and verify the baseline passes first. Flip 1 condition to prove the test fails red (restore only if probing in place).
