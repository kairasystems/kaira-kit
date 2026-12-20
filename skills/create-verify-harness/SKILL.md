---
name: create-verify-harness
description: "Generate or audit a project-local runnable verification skill (Launch, Doctor, Drive, Evidence, Cleanup) plus user-POV feature map."
disable-model-invocation: true
---

# Create Verify Harness

Generate a cold-agent-readable, project-local verification skill (e.g. `.agents/skills/verify-<app>/SKILL.md` or `docs/verify-<app>.md`) that exercises the real app without guessing setup commands.

## Modes
- **Generate *(default)*:** Interview the repo, author the runnable harness + user-POV `features/` map, and prove it runs once end to end.
- **Audit (`audit`):** Re-run the existing harness against `HEAD` and triage every failure as `doc drift` | `harness gap` | `product regression`.

## Generate Procedure
1. **Repo interview (read-only):** Identify build/start commands, required env/ports/seed fixtures, auth flow (never embed real secrets), health check, primary user journeys, and teardown commands.
2. **Author 5 mandatory sections:**
   - **Launch:** Deterministic startup with explicit port/URL/PID tracking and timeout bound.
   - **Doctor:** Fast preflight confirming binaries, env keys present (names only, never values), ports free or healthy, and fixtures ready.
   - **Drive:** Exact scripted/CLI/UI steps covering critical user journeys with binary pass/fail assertions (exit codes, response fields, rendered states).
   - **Evidence:** Save logs/screenshots/diffs outside temporary cleanup directories so evidence survives teardown.
   - **Cleanup:** Kill spawned processes, remove temp artifacts, restore modified fixtures, and preserve `Evidence` paths.
3. **User-POV feature map:** Create `features/` (1 concise file per user-facing capability: goal, entry point, happy path, key failure/refusal state, verification command).
4. **Live smoke proof:** Run `Doctor -> Launch -> Drive (1 critical path) -> Cleanup` once, verify `Evidence` survived cleanup, and record the current `HEAD` SHA as the sync marker.

## Audit Procedure
1. Check `HEAD` diff since the recorded sync commit.
2. Run the live pass on clean state (report `BLOCKED` if missing runtime/creds — never mark stale docs green).
3. Classify each discrepancy: `doc drift` (update harness/map), `harness gap` (fix check/script), or `product regression` (file/fix bug, do not weaken harness).

## Hard Rules
- Never put secrets, tokens, or personal home paths in the generated harness or feature map.
- Never replace a failed live run with a prose walkthrough.
- Keep cleanup non-destructive: stop only PIDs/temp paths owned by the harness run.
