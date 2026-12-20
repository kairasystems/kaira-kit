---
name: verify
description: Verify changes in kaira-kit from a fresh clone without a display or secrets.
---

# Verify kaira-kit

Run everything from the repository root using Node `>=20` and fake test inputs only.

1. Run the deterministic check suite:
   ```bash
   bash scripts/check.sh
   ```
2. If the diff changes `scripts/command-guard.mjs`, verify both a blocked and an allowed command directly via stdin:
   ```bash
   printf '{"toolCall":{"name":"run_command","args":{"CommandLine":"git stash drop"}}}\n' | node scripts/command-guard.mjs
   printf '{"toolCall":{"name":"run_command","args":{"CommandLine":"git status"}}}\n' | node scripts/command-guard.mjs
   ```
   Expected decisions: `deny` (`[local-git-wipe]`), then `allow`.
3. If evaluating a branch diff against a base ref, run:
   ```bash
   node scripts/floor-guard.mjs --base origin/main
   ```
4. Show the exact command output and exit codes in the final summary or PR description.
