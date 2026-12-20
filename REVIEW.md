# Review instructions

Failure in this repo means a guard bypass, a fail-open regression that lets destructive or secret-leaking actions through, a weakened test or floor threshold, or broken skill routing. Those are always Important.

- Cite a file and line as evidence for every claim about behavior.
- If a bug is part of a pattern across scripts, call out every matching site so all cases are fixed together.
- When changing `scripts/command-guard.mjs`, `scripts/floor-guard.mjs`, or `scripts/second-opinion.mjs`, check quoting/flag bypasses, symlink/traversal handling, Windows vs POSIX paths, and fail-closed limits.
- When changing `skills/` or `evals/routing.json`, verify frontmatter rules and routing accuracy/collisions.
- Skip generated files, lockfiles, SVG assets, and formatting issues that CI or tests already check.
- Style and naming are a Nit. Report five of those at most.
