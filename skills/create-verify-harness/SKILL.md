---
name: create-verify-harness
description: "Generate or audit a project-local runnable verification skill (Doctor, Launch, Drive, Evidence, Cleanup) plus user-POV feature map."
disable-model-invocation: true
---

# Create Verify Harness

Generate a cold-agent-readable verification harness (`.agents/skills/verify-<app>/SKILL.md`, or `docs/verify-<app>.md`) that runs the real app without guessing commands.

## Modes
- **Generate *(default)*:** Interview repo read-only, write harness + sibling `features/`, run 1 live smoke path.
- **Audit (`audit`):** Report-only by default (edit only if requested). Diff from sync marker, re-run live checks on clean state, triage `doc drift` | `harness gap` | `product regression`.

## Generate Procedure
1. **Interview (read-only):** Build/start commands, env names (never values), ports, seed fixtures, auth flow, health check, user journeys, teardown.
2. **Write 5 sections (run order):**
   - **Doctor:** Preflight binaries, env keys present, ports free/healthy, fixtures ready.
   - **Launch:** Deterministic startup with port/URL/PID tracking and timeout.
   - **Drive:** Scripted/CLI/UI steps with binary assertions (exit codes, fields, rendered states).
   - **Evidence:** Capture logs/screenshots during `Launch`/`Drive` in a gitignored path outside cleanup targets (e.g., `.verify-evidence/<run-id>/` or separate OS temp dir).
   - **Cleanup:** Always run in `finally` once any resource is acquired (incl. partial launch, timeout, or failed assertion); stop owned PIDs, delete temp artifacts, restore fixtures, confirm `Evidence` survives, and preserve the original failure.
3. **Feature map:** Write sibling `features/<capability>.md` (goal, entry point, happy path, refusal state, verify command).
4. **Live smoke:** Run `Doctor -> Launch -> Drive (1 critical path) -> Cleanup`, confirm `Evidence`, embed `<!-- verify-sync: <HEAD_SHA> -->` in the harness.

## Audit Procedure
1. Diff `verify-sync` to `HEAD` (if missing/unreachable on shallow clone, treat harness as unverified).
2. Run all critical `Drive` paths on clean state (fresh fixtures, no stale PIDs); mark unreachable checks `BLOCKED` per check.
3. Classify `doc drift` | `harness gap` | `product regression` (never weaken harness for app bugs). Update `verify-sync` only when edits are authorized and the full clean pass has zero unresolved discrepancies.

## Hard Rules
- Never embed secrets, tokens, or personal home paths.
- Never substitute a prose walkthrough for a failed live run.
- Stop only PIDs/temp paths owned by the run.
