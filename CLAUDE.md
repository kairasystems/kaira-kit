# kaira-kit

Read `rules/AGENTS.md` for operating rules; this file holds only what cannot be read directly from code for Claude Code and cloud sessions.

- Run checks with `bash scripts/check.sh` (or `node scripts/test-guards.mjs` and `node scripts/eval-routing.mjs`). Run `node scripts/floor-guard.mjs --base <ref>` before opening a PR because it compares against git history.
- Keep `skills/` at the expected plugin skill count; repository-local verification skills live under `.claude/skills/`.
- Leave `hooks.json`, `scripts/command-guard.mjs`, `scripts/floor-guard.mjs`, `scripts/test-guards.mjs`, `scripts/check.sh`, `.claude/`, `.github/`, `REVIEW.md`, and `CLAUDE.md` unchanged unless the task explicitly targets them, because they enforce what passes.
- Ask before merging PRs, pushing to `main`, publishing packages, or changing global settings outside this repo.
- Report blockers plainly instead of loosening guards, tests, or CI checks.
