# Kaira Kit Skill Catalog & Chaining Playbook

`kaira-kit` pairs zero-overhead, on-demand workflow skills with deterministic Node.js `>= 20` guardrails and isolated fresh-context subagents. User-invoked slash skills cost **0 context tokens** until called, and documentation files like this catalog never enter the model's context window automatically.

For daily plugin development, iterate and dogfood new skill shapes on the `dev` branch, fast-track critical guard/security fixes straight to `main`, and merge `dev -> main` once verified across multiple real sessions.

---

## 1. Quick Routing Matrix

| Situation | Entry Skill | Reasoning Effort | Verification Gate |
|---|---|---|---|
| Obvious 1-file fix or typo | Implement directly *(no skill needed)* | `low` | Existing unit test / CLI run |
| Raw idea needing an instant gut-check | `/before-building` | `low` | Confirmed choices before reading files |
| Large, foggy multi-session initiative | `/horizon-map` | `high` | Decision frontier + vertical slice #1 |
| Medium/complex single-session feature | `/grill-domain` -> `tdd-seams` | `medium` | Red-green seam tests + `floor-guard.mjs` |
| Full UI redesign or security audit | Installed dedicated UI / security skill | `medium`–`high` | Visual QA / security scan + `floor-guard.mjs` |
| Hard bug, crash, flake, or perf regression | `diagnose-loop` | `high` | Deterministic failing repro -> green fix |
| Irreversible, billing, quota, or public API change | `doubt-interrogate` | `high` | Executed repro / eval in `docs/evals/` |
| Project-local runnable app verification harness | `/create-verify-harness` | `medium` | Live `Doctor -> Launch -> Drive -> Cleanup` pass |
| Doc/ADR/`GLOSSARY.md` drift audit vs `HEAD` | `/drift-report` | `medium` | Paired `Design:` + `Code:` citations |
| Pre-merge cleanup & post-session learning | `[/simplify-work]` -> `/no-comments` -> `/two-axis-review` -> `/retro-evolve` | `medium` | `floor-guard.mjs` + Standards + Spec |

> **Not sure which path fits?** Run `/kaira-router` with a 1-sentence goal to select the lightest workflow and reasoning effort tier.

---

## 2. Five End-to-End Chaining Recipes

### Recipe 1 — Greenfield or Foggy Multi-Session System

**Chain:** `/before-building` -> `/horizon-map` -> `/grill-domain` -> `tdd-seams` + `constraints-guard` -> `[/simplify-work]` -> `/two-axis-review`

1. Surface 1–3 high-leverage architectural choices before touching code (`/before-building`).
2. Reframe ambiguous terms, chart a lean decision frontier in GitHub Issues or `docs/maps/<slug>.md`, stress-test 2 contrasting shapes, and carve vertical slices (`/horizon-map`).
3. Resolve each frontier ticket via `/grill-domain` (`GLOSSARY.md`, verbatim ADRs, throwaway prototypes).
4. Execute Slice 1 via `tdd-seams` + `constraints-guard`, optionally consolidate multi-step scaffolding via `/simplify-work`, then gate with `/two-axis-review`.

```text
/before-building We need a multi-tenant webhook dispatcher with retry quotas and dead-letter replay.
```

### Recipe 2 — Single-Session Feature Build

**Chain:** `/grill-domain` -> `tdd-seams` -> `[/simplify-work]` -> `/no-comments` -> `/two-axis-review`

1. Settle domain vocabulary and edge cases in 1–2 clickable rounds (`/grill-domain`, auto-deciding reversible trivia).
2. *(Optional on long interviews)* Run the pre-filled `/compact` checkpoint (`references/compaction-protocol.md`) before coding.
3. Build in tight vertical red-green slices at public seams (`tdd-seams`; `/compact` every 2–3 green slices on marathon builds).
4. *(Optional on multi-step builds)* Consolidate scaffolding, dead code, and shortcuts (`/simplify-work`).
5. Strip narration bloat and fix any root-cause workarounds (`/no-comments`).
6. Run `floor-guard.mjs` plus parallel Standards and Spec reviewers (`/two-axis-review`).

```text
/grill-domain Add per-workspace rate-limit overrides to src/ratelimit/ before I implement it.
```

### Recipe 3 — Hard Bug, Flaky Test, or Performance Regression

**Chain:** `diagnose-loop` -> `tdd-seams` -> `/cross-family-review` (`--preset fast` or `diff`)

1. Lock a deterministic failing reproduction command **before** theorizing (`diagnose-loop` Phase 1).
2. Trace the minimal root cause, fix at the public seam with a regression test (`tdd-seams`), and verify the exact repro turns green.
3. Run a read-only cross-family sanity check (`--preset fast` or `diff`) to spot missed edge cases.

```text
Use diagnose-loop to reproduce and fix the intermittent timeout in tests/worker-pool.test.mjs.
```

### Recipe 4 — High-Stakes / Irreversible Change (Billing, Auth, Quotas, Public API, Visual UI)

**Chain:** `doubt-interrogate` -> `/two-axis-review` -> `/cross-family-review` (`--preset deep`, `claude-fast`, or `visual`)

1. Challenge assumptions with `doubt-interrogate` (Mode 2 `interrogate` for executed repros, or Mode 4 `risky-changes` saving 10–20+ cases to `docs/evals/`).
2. Run `/two-axis-review` (`floor-guard.mjs` + Standards + Spec).
3. Pull an independent model family (`--preset deep` on Codex `gpt-6.3-astra`, `--preset claude-fast` <= 16 KiB on Claude, or `--preset visual` for UI screenshots).

```text
/cross-family-review Run --preset deep on docs/designs/quota-billing.md and --preset claude-fast on src/billing/charge.ts.
```

### Recipe 5 — Post-Session Hardening Loop

**Chain:** `/retro-evolve` *(after any rough session, bug postmortem, or PR review)*

1. Inspect the session transcript, git history, and optional `.agent-memory/failures.jsonl` via `scripts/memory-audit.mjs`.
2. Route each concrete finding to the highest effective lever (Architecture -> Types -> Deterministic check -> Behavior test -> `CODING_STANDARDS.md` -> Shrink always-on rules -> 1-change skill edit).
3. Apply approved changes, verify tests pass, and mark promoted `failures.jsonl` rows `"promoted": true`.

```text
/retro-evolve Audit this session and any open .agent-memory/failures.jsonl items to propose concrete check or skill upgrades.
```

---

## 3. Artifact Handoff Map

| Artifact | Purpose | Written / Updated By | Read / Enforced By |
|---|---|---|---|
| `GLOSSARY.md` / `GLOSSARY-MAP.md` | Shared domain vocabulary (free of implementation details) | `/grill-domain` | `/grill-domain`, `/horizon-map`, `AGENTS.md` |
| `docs/adr/NNNN-slug.md` | Concise verbatim record of hard-to-reverse trade-offs | `/grill-domain` | `/horizon-map`, `/two-axis-review` |
| `docs/maps/<slug>.md` | Lean decision frontier index + vertical slice handoffs | `/horizon-map` | `/horizon-map`, `tdd-seams` |
| `CONSTRAINTS.md` + `.constraintsignore` | Enforced quality floor, thresholds, and expiring exceptions | `constraints-guard` | `scripts/floor-guard.mjs`, `/two-axis-review` |
| `CODING_STANDARDS.md` | Repo-specific judgment calls (never formatting/lint rules) | Repo setup / `/retro-evolve` | `kaira-standards-reviewer`, `/two-axis-review` |
| `.agent-memory/` *(git-ignored)* | Local session handoff (`handoff.md`) & failure log (`failures.jsonl`) | `/kaira-router`, `/retro-evolve` | `scripts/memory-audit.mjs`, `/retro-evolve` |

---

## 4. Complete 15-Skill Reference

### Group A: User-Invoked Slash Skills (`disable-model-invocation: true`, 0 Background Token Cost)

1. **`/kaira-router`** ([`SKILL.md`](../skills/kaira-router/SKILL.md))
   - **When to use:** Starting a non-trivial task, picking reasoning effort (`low`/`medium`/`high`), or deciding whether to continue, `/compact`, delegate to a subagent, or open a new chat at a phase boundary.
   - **When to skip:** Trivial 1-file fixes where you already know the exact edit.
   - **Chaining:** Entry point -> routes to `/before-building`, `/horizon-map`, `/grill-domain`, `diagnose-loop`, or `/two-axis-review`.
   - **Example:** `/kaira-router We need to add webhook signature verification without breaking existing consumers.`

2. **`/before-building`** ([`SKILL.md`](../skills/before-building/SKILL.md))
   - **When to use:** Raw concept before opening files — surfaces 1–3 consequential choices immediately (`0` tool calls), runs `4x4` pure-judgment taste extraction, or sharpens a draft prompt (Mode C `sharpen`).
   - **When to skip:** Requirements and boundaries are already written in an accepted spec.
   - **Chaining:** *Before* `/horizon-map` or `/grill-domain`.
   - **Example:** `/before-building 4x4 I want a CLI tool that validates API docs against OpenAPI specs.`

3. **`/create-verify-harness`** ([`SKILL.md`](../skills/create-verify-harness/SKILL.md))
   - **When to use:** Generating or auditing a project-local runnable verification harness (`Doctor`, `Launch`, `Drive`, `Evidence`, `Cleanup`) plus sibling `features/` map.
   - **When to skip:** Pure libraries with no runtime server/CLI/UI journey beyond unit tests.
   - **Chaining:** Run once during project setup, then `/create-verify-harness audit` after major runtime changes.
   - **Example:** `/create-verify-harness Create a verification harness for this API and run one smoke pass.`

4. **`/drift-report`** ([`SKILL.md`](../skills/drift-report/SKILL.md))
   - **When to use:** Read-only forward & reverse audit comparing checked-in docs, ADRs, `GLOSSARY.md`, and `README.md` against `HEAD` with paired `Design:`/`Code:` citations.
   - **When to skip:** Mid-implementation scratch edits before contracts stabilize.
   - **Chaining:** Pre-release or post-refactor -> feed confirmed findings into doc edits or ADR updates.
   - **Example:** `/drift-report Audit docs/ and README.md against HEAD without editing files.`

5. **`/horizon-map`** ([`SKILL.md`](../skills/horizon-map/SKILL.md))
   - **When to use:** Multi-session initiatives with fog, competing problem shapes, or hard-to-reverse architecture. Resolves at most 1 decision ticket per session and hands off vertical slices.
   - **When to skip:** Anything solvable in one session (use `/grill-domain` or `tdd-seams`).
   - **Chaining:** `/before-building` -> `/horizon-map` -> `/grill-domain` / `tdd-seams`.
   - **Example:** `/horizon-map Reframe and chart a decision frontier for migrating our job runner from polling to queues.`

6. **`/grill-domain`** ([`SKILL.md`](../skills/grill-domain/SKILL.md))
   - **When to use:** Before coding a medium/complex feature when domain names, invariants, or UI feel need fast clickable alignment (`ask_question` cards), `GLOSSARY.md` modeling, or throwaway prototypes.
   - **When to skip:** Bug fixes with clear specs (use `diagnose-loop`).
   - **Chaining:** `/horizon-map` -> `/grill-domain` -> `tdd-seams`.
   - **Example:** `/grill-domain Interview me on subscription pause/resume states and update GLOSSARY.md.`

7. **`/simplify-work`** ([`SKILL.md`](../skills/simplify-work/SKILL.md))
   - **When to use:** After green tests on a multi-step branch to flatten intermediate scaffolding, consolidate same-invariant helpers, delete orphaned dead code/leftovers, and fix shortcuts properly with seam tests + `floor-guard.mjs`.
   - **When to skip:** Single-slice or already-minimal diffs (`"Nothing worth simplifying"`), or failing test suites (fix red tests via `diagnose-loop` / `tdd-seams` first).
   - **Chaining:** `tdd-seams` -> `/simplify-work` -> `/no-comments` -> `/two-axis-review`.
   - **Example:** `/simplify-work Consolidate this branch against main without refactoring unrelated legacy code.`

8. **`/no-comments`** ([`SKILL.md`](../skills/no-comments/SKILL.md))
   - **When to use:** Before code review to strip narration comments, commented-out code, and `MUST KILL` workarounds across your branch diff and untracked files.
   - **When to skip:** Empty diffs or pure documentation edits.
   - **Chaining:** `tdd-seams` -> `/no-comments` -> `/two-axis-review`.
   - **Example:** `/no-comments Audit my branch diff against main and eliminate any workaround comments.`

9. **`/two-axis-review`** ([`SKILL.md`](../skills/two-axis-review/SKILL.md))
   - **When to use:** Pre-merge quality gate running `floor-guard.mjs` first, then parallel isolated Standards (Axis 1) and Spec (Axis 2) reviewers reporting top 5 `Freq x Impact` findings per axis.
   - **When to skip:** Before tests or builds exist for a slice.
   - **Chaining:** `/no-comments` -> `/two-axis-review` -> optional `/cross-family-review`.
   - **Example:** `/two-axis-review Review my branch against main using docs/designs/webhook-retries.md as the spec.`

10. **`/cross-family-review`** ([`SKILL.md`](../skills/cross-family-review/SKILL.md))
    - **When to use:** Read-only second opinions via `scripts/second-opinion.mjs` on OpenAI Codex (`fast`, `diff`, `deep`, `visual`, `triage`) or `16 KiB`-capped Antigravity Claude (`claude-fast`, `claude-deep`, `claude-opus`).
    - **When to skip:** Routine edits where single-model tests and `floor-guard.mjs` suffice.
    - **Chaining:** `/two-axis-review` or `doubt-interrogate` -> `/cross-family-review`.
    - **Example:** `/cross-family-review Run --preset visual on preview.png to audit feed-scale legibility and claim accuracy.`

11. **`/retro-evolve`** ([`SKILL.md`](../skills/retro-evolve/SKILL.md))
    - **When to use:** End of a rough session, after resolving a subtle bug, or when reviewing `.agent-memory/failures.jsonl` to promote concrete checks, shrink rules, or propose 1-change skill updates.
    - **When to skip:** Smooth sessions with no new failure modes (`KEEP_BASE`).
    - **Chaining:** Post-merge / post-session -> feeds deterministic guards and skills for future sessions.
    - **Example:** `/retro-evolve Mine this session and recent git commits for missing automated checks.`

### Group B: Auto-Triggered Guardrail Skills

12. **`tdd-seams`** ([`SKILL.md`](../skills/tdd-seams/SKILL.md))
    - **When to use:** Implementing logic, fixing bugs, or refactoring across public module boundaries (agrees seams first, writes one failing behavioral test per vertical slice, checks must-not-break boundaries).
    - **When to skip:** Pure copy, static assets, or markdown-only edits.
    - **Chaining:** `/grill-domain` -> `tdd-seams` + `constraints-guard` -> `/simplify-work` -> `/no-comments`.
    - **Example:** `Implement the retry backoff slice with tdd-seams; propose the public seam first.`

13. **`constraints-guard`** ([`SKILL.md`](../skills/constraints-guard/SKILL.md))
    - **When to use:** Setting up `CONSTRAINTS.md` with an external check, running `floor-guard.mjs`, or verifying third-party library/framework APIs against official docs before writing code.
    - **When to skip:** Purely standard-library code with an established `CONSTRAINTS.md`.
    - **Chaining:** Paired with `tdd-seams` during builds and `/two-axis-review` at merge.
    - **Example:** `Use constraints-guard to set up CONSTRAINTS.md for this TypeScript service and verify the floor.`

14. **`diagnose-loop`** ([`SKILL.md`](../skills/diagnose-loop/SKILL.md))
    - **When to use:** Bugs, test failures, crashes, flakes, or performance regressions — enforces a fast red reproduction command before reading code to theorize.
    - **When to skip:** New greenfield features with no failing behavior.
    - **Chaining:** `diagnose-loop` -> `tdd-seams` (regression test) -> `/two-axis-review`.
    - **Example:** `Follow diagnose-loop to isolate why worker-pool exits 1 under concurrent load.`

15. **`doubt-interrogate`** ([`SKILL.md`](../skills/doubt-interrogate/SKILL.md))
    - **When to use:** Adversarial verification (`doubt`, executed `interrogate`, `decisions`, `risky-changes` evals, Mode 5 `blast-radius` 5-rung proof ladder, and Mode 6 `ground`/brake valve) on high-stakes diffs, billing/quota logic, or contested designs.
    - **When to skip:** Low-risk local refactors.
    - **Chaining:** `doubt-interrogate` -> `/cross-family-review` -> `/two-axis-review`.
    - **Example:** `Run doubt-interrogate in blast-radius mode on src/billing/ and climb the proof ladder.`

---

## 5. Subagents & Standalone CLI Scripts

### 6 Fresh-Context Subagents (`agents/`)

| Subagent | Spawned By | Role |
|---|---|---|
| [`kaira-comment-sicko`](../agents/kaira-comment-sicko.md) | `/no-comments` | Flags narration bloat and `MUST KILL` workaround comments |
| [`kaira-standards-reviewer`](../agents/kaira-standards-reviewer.md) | `/two-axis-review` | Axis 1 review against `CODING_STANDARDS.md` + 12 Fowler smells |
| [`kaira-spec-reviewer`](../agents/kaira-spec-reviewer.md) | `/two-axis-review` | Axis 2 review against spec/ticket acceptance criteria |
| [`kaira-inventive-catalyst`](../agents/kaira-inventive-catalyst.md) | `/horizon-map`, `/grill-domain` | TRIZ zero-context critic for breaking architectural deadlocks |
| [`kaira-comprehension-check`](../agents/kaira-comprehension-check.md) | Pre-implementation review | Zero-context *Paraphrase First* naive-reader auditor |
| [`kaira-plan-reviewer`](../agents/kaira-plan-reviewer.md) | Pre-implementation review | Zoom-out reuse search, Zero-Decision Rule, and `Create/Modify/Delete` allowlist |

### 10 Zero-Dependency Node.js `>= 20` Scripts (`scripts/`)

```bash
# 1. Anti-cheating diff gate (supports --format text|json|sarif, --json, --out, --exclude-rules, --capabilities)
node scripts/floor-guard.mjs --base main
node scripts/floor-guard.mjs --base main --format sarif --out .kaira/reports/floor-guard.sarif.json
node scripts/floor-guard.mjs --capabilities

# 2. Export symlink-free skills to other clients (agents, claude, gemini, github)
node scripts/export-skills.mjs --target /path/to/repo --clients agents,claude,gemini,github

# 3. Cross-family second opinion (dry-run inspects exact model, flags, and payload bytes)
node scripts/second-opinion.mjs --preset diff --base main --dry-run

# 4. Validate & inspect optional .agent-memory/failures.jsonl logs (blocks confounded promotions)
node scripts/memory-audit.mjs --roots /path/to/projects

# 5. External scanner JSON threshold gate (semgrep / axe / generic; fails closed on 0 scanned or errors)
node scripts/quality-gate.mjs --input report.json --json

# 6. Tier 2 routing & collision eval + offline recall / stale-hash scorer
node scripts/eval-routing.mjs --json
node scripts/eval-score.mjs --fixtures fixtures.json --json

# 7. Run full guard, hook & skill-integrity self-test suite (268+ assertions on Windows, +1 POSIX shim test on Linux/macOS)
node scripts/test-guards.mjs
```

All CLI scripts stay single-file zero-dependency ESM modules (`Node >= 20`) and accept optional `--json` (`schemaVersion: 1`, `ok`, `errorKind: "finding" | "infra"`, `next[]`). Run `--help` on any script for its exact flags and exit codes (`0` clean, `1` finding, `2` infra/usage; `second-opinion.mjs` also returns `3` on model mismatch and `124` on timeout).

[`scripts/command-guard.mjs`](../scripts/command-guard.mjs) runs automatically via [`hooks.json`](../hooks.json) on `PreToolUse` (`run_command`) to block destructive shell commands, and [`scripts/context-nudge.mjs`](../scripts/context-nudge.mjs) runs on `PreInvocation` (`invocationNum === 0`) to show a zero-token `/compact` reminder when session transcripts cross size thresholds.
