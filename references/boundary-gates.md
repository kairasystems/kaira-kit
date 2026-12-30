# Domain Boundary Gates (Disclosed Reference)

Load and enforce ONLY the section(s) matching the active task or diff.

## FFI / Native Bridges (`cdylib`, Host-Engine Bindings)
- Require an executed end-to-end host-engine smoke verification result before passing Spec review.

## Registries / Loaders / Schemas
- Require executed load-time validation evidence before passing Spec review:
  1. A malformed fixture is explicitly rejected at the load boundary.
  2. A valid control fixture passes.

## Recursive Parsers / Unpackers / AST Tree-Walkers
- Lock a multi-target fixture covering both **sibling** and **nested** targets and assert the complete expected output (never first-match-only checks).

## Simulation / Cross-Platform Parity
- Verify deterministic snapshot/replay behavior and Windows/WSL parity before closing any simulation gate.

## Multi-Page UI / Visual QA
- Before multi-page UI builds, lock surface polarity and design tokens (`DESIGN.md` or ADR).
- During screenshot/visual QA (`--preset visual`), audit: visual hierarchy, clipping, alignment, contrast, broken UI states, legibility at target viewport/feed display scale, and claim-vs-evidence copy accuracy (flag wording stronger than what the product proves).

## External Untrusted Ingestion (Skills, Prompts, Evolution Gates)
- Whenever skills, prompts, or evolution gates ingest external suggestions or untrusted artifacts, run explicit quarantine sanitization verification before evaluation or promotion.
- Third-party skill/hook security check: inspect outbound network calls, out-of-scope file access, prompt-injection text, typosquatting, run sandboxed first, and pin exact commit SHAs.
- Global-only executable config: never read shell/judge commands from untrusted project files.

## API Contracts & Idempotency (§6)
- Design mutating external/retryable endpoints with explicit idempotency keys (scoped per actor + route + key, storing canonical outcome) and Hyrum's Law awareness for observable behavior.
- Enforce the 3-outcome timeout rule: `succeeded`, `failed`, or `unknown` (never assume timeout = not committed).
- Record definitive failures (e.g., declined/invalid -> `failed`) so retries replay the final answer; leave unknown failures (timeout/dropped connection) `in_progress` to reconcile.
- Derive state cleanly, prefer temp+rename atomic writes, and verify run-twice + mid-write crash recovery.

## Observability & Operational Readiness
- Start with 2–4 on-call questions before instrumenting.
- Log structured JSON with correlation ID and explicit `entryPoint`; keep metric label cardinality bounded (use histograms for latency/sizes).
- Attach 3-line runbooks to every alert, and self-verify emitted telemetry against a real run before closing.

## Database / Schema Expand & Contract
- Sequence breaking schema changes as `expand (dual-write/nullable) -> backfill -> switch reads -> contract (drop old)` across separate deploys.
- Require a tested `down` migration, non-blocking index creation (e.g. `CREATE INDEX CONCURRENTLY`), and zombie-code removal after contraction.
- Before stopping writes to a `NOT NULL` column, make it nullable first (or inserts fail until the drop); note that a `down` migration restores schema shape, not dropped data—back up deleted data and test restoring it.

## Performance & Benchmark Claims
- Before acting on any perf number, vet 7 checks: (1) decision + noise floor named up front, (2) baseline captured on unchanged code, (3) warm-up vs cold separated, (4) representative payload/data size, (5) `Lab` vs `Field` vs `Trace` vs `not measured` labeled, (6) variance vs delta checked, (7) `"why not double?"` sanity check.
- **Neutral is a revert:** revert speculative perf changes that fail to beat noise floor. Record reverted attempts in an append-only `PERF.md` ledger.

## Stateful / Money / Permission Property Adequacy
- Declare `values:` (domain inputs), `pinned:` (fixed invariants), and `refuses:` (explicit rejection cases) plus coverage tier (`exhaustive` | `bounded` | `sampled`).
- Separate files/keys/branches per concurrent actor and merge at read; prose instructions are never concurrency control.
- Test boundary values (`0`, negative, fractional, past-limit) and assert explicit refusal (never silent clamp or fake success).

## Scheduled / Unattended Loops
- Require an explicit end bound (`<= 7d`), zero-authority ticks (ticks only say "carry on", never authorize new scope/deploys/ADRs), retry-once cap, 3-round stall stop, and a clear disarm command.
- Keep a 4-part contract: `Objective / Constraints / Validate / Stop` with anti-reward-hacking rules and non-destructive drift recovery (never blanket `reset`/`stash`).

## External PR / Issue Provenance Triage
- Before deep code review on public/external PRs, check intent and origin: real user bug or genuine product improvement vs. contributor-list farming or LLM-hallucinated unreachable defects.

## Defensive Prose & Claims (`DROP | CALIBRATE | RELOCATE | KEEP`)
- Audit caveats and claims before shipping: **`DROP`** dead filler, **`CALIBRATE`** wording to match actual proof, **`RELOCATE`** edge details to `references/`, **`KEEP`** real uncertainty hedges and hard safety rails.

## Git Worktree Safety Traps
- Detect primary checkout vs linked worktree (`--git-dir` vs `--git-common-dir`).
- Copy `.env` (never symlink); **never symlink `node_modules`**; pin Docker Compose `name:`; rebuild generated output (fresh worktrees omit gitignored fixtures); use `git worktree repair` (never blind prune) on moves, and clean up post-merge.
