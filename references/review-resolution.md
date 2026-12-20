# Review Resolution & Convergence Protocol

Disclosed reference for multi-reviewer and cross-family triage (`two-axis-review`, `cross-family-review`).

## 1. Neutral Brief & Reviewer Status Accounting
- **Non-steering brief:** Pass only `ARTIFACT + CONTRACT` (+ commands/paths). Never hint suspected bugs, never cross-leak reviewer outputs between axes, and do not spawn duplicate in-flight reviews for the same diff.
- **Agreement is not proof:** Multiple models agreeing can share training blind spots. Verify findings against live code or executed commands.
- **Reviewer Status table (`not run` ≠ clean):**
  | Reviewer | Status | Findings | Dropped |
  |---|---|---|---|
  | `floor-guard.mjs` | `completed` \| `not run` | `<n>` | `0` |
  | `kaira-standards-reviewer` | `completed` \| `not run` | `<n>` | `<n>` |
  | `kaira-spec-reviewer` | `completed` \| `not run` | `<n>` | `<n>` |
  | `second-opinion.mjs` | `completed` \| `not run` | `<n>` | `<n>` |
- **Missing severity = blocker:** Treat any verified defect lacking a severity label as a blocker until triaged explicitly.
- **Contradiction-audit write halt:** When two sources or specs contradict each other, emit 0 file-write calls in the same turn until resolved.

## 2. 4-Way Finding Triage
Classify every finding individually with a checkable reference (`file:line` or command output):
- **`PROPOSE FIX`:** Valid + actionable defect, contract break, or real risk; propose the minimal root-cause fix.
- **`CONTEST`:** Refute with direct `file:line` or executed-command evidence. **Non-contestable:** deterministic tool/CLI errors (`floor-guard`, compiler, test failures) and zero-context comprehension gaps (unable to paraphrase the contract) cannot be dismissed as reviewer opinion.
- **`ESCALATE`:** Irreversible contract, product/UX trade-off, ADR conflict, or ambiguous spec belonging to the human owner.
- **`DECLINE`:** Out of scope, taste preference, or speculative bloat (never add doc bloat solely to appease a zero-context reviewer).

## 3. Anti-Bias & Convergence Rules
- **`>50%` reject re-read:** If you reject or decline more than half of a reviewer's findings, pause and re-read the diff/spec from scratch to check for defensiveness or blind spots before closing.
- **Bounded loop & stall stop:** Cap re-audit rounds (`max 1` re-audit per axis for routine diffs; `max 3` total cycles). Track every item as:
  - **`Settled`:** Agreed closed (`PROPOSE FIX` verified or `CONTEST`/`DECLINE` accepted).
  - **`Fixed`:** Patch applied and verified by command output *after last edit*.
  - **`Churn`:** Same item reopened twice without new evidence -> stop looping and `ESCALATE`.
- **Clean-checkout & hand-mutation probe:** For subtle tests, verify on a clean state (or throwaway `git archive HEAD | tar -x` copy) by flipping 1 condition and proving the test fails red before restoring.
