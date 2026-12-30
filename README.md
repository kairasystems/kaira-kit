<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/github-header-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/github-header-light.svg" />
    <img alt="Kaira Kit — Floor &amp; Shell Guards, Cross-Family Review" src="./assets/github-header-light.svg" width="100%" />
  </picture>
</p>

<h1 align="center">Kaira Kit (<code>kaira-kit</code>)</h1>

<p align="center">
  <strong>Deterministic anti-cheating guards, cross-family second-opinion reviews, and high-rigor TDD workflows for Google Antigravity.</strong>
</p>

<p align="center">
  <a href="https://github.com/kairasystems/kaira-kit/actions/workflows/ci.yml"><img src="https://github.com/kairasystems/kaira-kit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-003580.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-0F172A.svg" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/dependencies-zero-334155.svg" alt="Zero Dependencies" />
</p>

---

Prompt-only AI coding rules fail silently: agents add `@ts-ignore`, `.skip` failing tests, swallow errors in empty `catch {}` blocks, or tunnel-vision inside a single model family. `kaira-kit` pairs lean, on-demand engineering skills with **executable zero-dependency Node.js guardrails**, **automated tests**, and **read-only cross-family verification** (OpenAI Codex CLI + quota-capped Claude).

## Why `kaira-kit`?

- **Mechanical checks beat prose:** Ships with [`command-guard.mjs`](scripts/command-guard.mjs) (quote-aware shell tokenizer, wrapper unwrapper, `local-git-wipe` rules, and `argv`-level `PreToolUse` hook), [`context-nudge.mjs`](scripts/context-nudge.mjs) (zero-token `PreInvocation` `/compact` threshold reminder), [`floor-guard.mjs`](scripts/floor-guard.mjs) (diff-scoped anti-cheating & path-leak gate with SARIF 2.1.0, `--format`, `--capabilities`, and `.kaira/ignore`), [`export-skills.mjs`](scripts/export-skills.mjs) (symlink-free multi-client skill exporter with `--check`), [`second-opinion.mjs`](scripts/second-opinion.mjs) (hardened cross-family runner), [`memory-audit.mjs`](scripts/memory-audit.mjs) (JSONL failure-log & `confounded` attribution validator), [`quality-gate.mjs`](scripts/quality-gate.mjs) (scanner JSON threshold gate), [`eval-routing.mjs`](scripts/eval-routing.mjs) (Tier 2 routing/collision ratchet), and [`eval-score.mjs`](scripts/eval-score.mjs) (offline recall & stale-hash scorer), verified by [`scripts/test-guards.mjs`](scripts/test-guards.mjs) (single-file zero-dependency scripts).
- **Human-near-the-loop & ecological compute:** Agents own reversible design and implementation choices autonomously inside hard escalation gates, right-sizing primary models (`/plan`, Flash/Pro/Neon) and subagent `Model` tiers (`flash_lite`/`flash`/`inherit`/`pro`) while keeping always-on [`rules/AGENTS.md`](rules/AGENTS.md) static (~2.8 KB, 2,812 bytes) and all 15 `SKILL.md` files under `3 KiB` (`3,072 B`) via disclosed `references/`.
- **Cross-family blind-spot detection without quota burn:** Runs primary work on Gemini 4, then pulls read-only second opinions from OpenAI Codex (`gpt-6.2-sol`, `gpt-6.3-astra`, `gpt-6.1-terra`, `gpt-6-luna`) or quota-capped Claude (`claude-sonnet-5-5`, `claude-opus-5-5`, `16 KiB` cap) while blocking `ultra` task delegation by default.
- **Composable by design:** Never competes with dedicated multi-phase spec pipelines, UI craft skills, or security-audit plugins already installed in your workspace.

---

## Prerequisites

- **Standalone guard scripts & tests** (`command-guard.mjs`, `floor-guard.mjs`, `npm test`): **Node.js `>= 20`** and **`git`** (usable in any repo or CI pipeline, zero npm dependencies).
- **Antigravity plugin install & Claude presets** (`claude-fast`, `claude-deep`, `claude-opus`): **`agy` CLI** (Google Antigravity).
- **OpenAI Codex presets** (`fast`, `diff`, `deep`, `visual`, `triage`): **`codex` CLI** signed in to OpenAI/ChatGPT.

---

## Quick Start (30 Seconds)

```bash
# 1. Clone and run the self-test suite (zero dependencies)
git clone https://github.com/kairasystems/kaira-kit.git
cd kaira-kit
npm test

# 2. Validate strict plugin manifest & install into Antigravity
agy plugin validate . --strict
agy plugin install .
agy plugin list
```

---

## What `floor-guard.mjs` Catches

Run `node scripts/floor-guard.mjs --base main` before merge or in CI. It inspects your branch diff (committed + staged + unstaged + untracked files) and exits `1` on shortcuts without ever printing line contents (so secrets cannot leak into logs):

```text
floor-guard: 4 floor violation(s):
  [silenced-checker] src/bad.ts:1
  [unfinished-work] src/bad.ts:2
  [test-made-easier] src/app.test.ts:2
  [assertion-removed] src/app.test.ts:2 (removed)

Fix the violations or route intentional exceptions through CONSTRAINTS.md with owner + expiry.
```

Supports `.constraintsignore` glob patterns at the repository root to exclude generated fixtures or vendored paths.

---

## End-to-End Workflow

```text
/before-building  ──>  [/horizon-map (multi-session)]  ──>  /grill-domain  ──>  tdd-seams
(0 tools / 4x4)        (reframe -> decision frontier         (GLOSSARY + ADR)    + constraints-guard
                        -> dual-shape -> vertical slices)                        + diagnose-loop + doubt-interrogate
                                                                                 + [PreToolUse: command-guard.mjs]
                                                                                       │
                                                                                       v
[/simplify-work]  ──>  /no-comments  ──>  /two-axis-review  ──>  /cross-family-review  ──>  /retro-evolve
(consolidate &         (Comment Sicko)    (floor-guard +          (Codex / Claude           (Level 2: machinery & domain
 delete leftovers)                         Standards || Spec)      read-only 2nd opinion)    checks + 1-change skills)
```

> **Full playbook & chaining recipes:** See [docs/SKILL_CATALOG.md](docs/SKILL_CATALOG.md) for situation-based skill chains, artifact handoffs, and copy-paste prompts for all 15 skills.

---

## What's Inside

### 15 Skills (`skills/`)

- **User-invoked (`disable-model-invocation: true`, 0 background token cost):**
  - [`kaira-router`](skills/kaira-router/SKILL.md) — Task router, reasoning-effort guide, and KV-cache-aware Phase Boundary context-hygiene tree
  - [`before-building`](skills/before-building/SKILL.md) — Instant 1–3 consequential choices filter (0 tools), `4x4` taste extraction, or `sharpen` prompt deepener
  - [`create-verify-harness`](skills/create-verify-harness/SKILL.md) — Generates/audits project-local runnable verification harnesses (`Launch / Doctor / Drive / Evidence / Cleanup`) + user-POV `features/` map
  - [`drift-report`](skills/drift-report/SKILL.md) — Read-only forward & reverse audit of docs/ADRs/`GLOSSARY.md`/`README.md` vs `HEAD` with paired `path:line` citations
  - [`horizon-map`](skills/horizon-map/SKILL.md) — Multi-session foggy initiative planner: Reframe Gate -> decision frontier (GitHub Issues or local `docs/maps/`) -> dual-shape architecture check + optional cross-family stress-test -> vertical 1-session TDD slices
  - [`grill-domain`](skills/grill-domain/SKILL.md) — Click-first, priority-ranked frontier interview (`ask_question` cards with rationale) + `GLOSSARY.md` / `GLOSSARY-MAP.md` + scenario testing + verbatim ADRs + throwaway prototypes
  - [`simplify-work`](skills/simplify-work/SKILL.md) — Post-green consolidation for multi-step branches: dead code, scaffolding flattening, guarded reuse, and root-cause shortcut fixes verified by `floor-guard.mjs`
  - [`no-comments`](skills/no-comments/SKILL.md) — Comment bloat removal and `MUST KILL` workaround root-cause audit (`kaira-comment-sicko`)
  - [`two-axis-review`](skills/two-axis-review/SKILL.md) — `floor-guard.mjs` + parallel Standards & Spec review (`Freq x Impact`, including untracked files) + optional Cross-Family axis
  - [`cross-family-review`](skills/cross-family-review/SKILL.md) — Read-only second opinions via `second-opinion.mjs` (OpenAI Codex presets and `16 KiB`-capped Claude)
  - [`retro-evolve`](skills/retro-evolve/SKILL.md) — Level 2 post-session learning loop (machinery `INV` vs. domain/rules `DOM` audit, `no-prose` & prefix-cache audit, ratcheted checks, 6-month skill filter)
- **Model-invoked (on demand):**
  - [`constraints-guard`](skills/constraints-guard/SKILL.md) — `CONSTRAINTS.md` quality bar, `floor-guard.mjs` enforcement, quarantine sanitization verification for ingested external suggestions (`v2.1.1`), and official-doc verification
  - [`tdd-seams`](skills/tdd-seams/SKILL.md) — Deep modules + vertical-slice Red-Green TDD at agreed seams, including deterministic snapshot/replay and Windows/WSL parity before closing simulation gates (`v2.1.1`)
  - [`diagnose-loop`](skills/diagnose-loop/SKILL.md) — 6-phase debugging loop (mandatory failing repro command before theorizing)
  - [`doubt-interrogate`](skills/doubt-interrogate/SKILL.md) — Blind doubt, executed `interrogate`, `decisions`, `risky-changes`, `blast-radius` 5-rung proof ladder, and `ground` / brake valve

### 6 Fresh-Context Subagents (`agents/`)

- [`kaira-comment-sicko`](agents/kaira-comment-sicko.md) — Strips comment bloat and flags workarounds with `MUST KILL`
- [`kaira-standards-reviewer`](agents/kaira-standards-reviewer.md) — Axis 1: `CODING_STANDARDS.md` + 12 Fowler code smells (`Freq x Impact`)
- [`kaira-spec-reviewer`](agents/kaira-spec-reviewer.md) — Axis 2: Spec compliance, missing requirements, and scope creep
- [`kaira-inventive-catalyst`](agents/kaira-inventive-catalyst.md) — TRIZ-based fresh-context (*Goldfish*) architecture critic for breaking false compromises
- [`kaira-comprehension-check`](agents/kaira-comprehension-check.md) — Zero-context *Paraphrase First* naive-reader auditor for specs, plans, and docs
- [`kaira-plan-reviewer`](agents/kaira-plan-reviewer.md) — Pre-implementation auditor: zoom-out reuse search, Zero-Decision Rule, and `Create/Modify/Delete` allowlist

### Hook, Deterministic Scripts & Templates

- [`hooks.json`](hooks.json) + [`scripts/command-guard.mjs`](scripts/command-guard.mjs) + [`scripts/context-nudge.mjs`](scripts/context-nudge.mjs) — `PreToolUse` safety hook (quote-aware tokenizer, recursive wrapper unwrapping, structured `argv` rules) plus zero-token `PreInvocation` `/compact` threshold reminder
- [`scripts/floor-guard.mjs`](scripts/floor-guard.mjs) — Diff-scoped anti-cheating gate catching `@ts-ignore`, `eslint-disable`, `# noqa`, `.skip`, empty `catch {}`, deleted tests/assertions, loosened `CONSTRAINTS.md` thresholds, and hardcoded user home paths; supports `--format text|json|sarif` (SARIF 2.1.0 + `kaira/v1` fingerprints), `--json`, `--out`, `--exclude-rules`, `--capabilities` (`kaira-spoke/v1`), `.constraintsignore`, and `.kaira/ignore`
- [`scripts/export-skills.mjs`](scripts/export-skills.mjs) — Symlink-free multi-client skill exporter (`agents`, `claude`, `gemini`, `github`) with `--check` drift verification
- [`scripts/second-opinion.mjs`](scripts/second-opinion.mjs) — Read-only cross-family runner with `--dry-run`, `--json` (`schemaVersion: 1`), `ultra` guard, provider-scoped env allowlist, SHA-256 anti-breakout fences, atomic `--out`, model-mismatch guard (`exit 3`), timeout reporting (`exit 124`), junction-safe CLI entrypoint, and `16 KiB` Claude quota cap
- [`scripts/memory-audit.mjs`](scripts/memory-audit.mjs) — Schema validator, `confounded`-attribution blocker, `--target`/`--all`/`--json` flags, and cross-project aggregator for optional git-ignored `.agent-memory/failures.jsonl` logs
- [`scripts/quality-gate.mjs`](scripts/quality-gate.mjs) — Zero-dependency `semgrep`/`axe`/generic JSON threshold gate (`--tool`, `--min-scanned`, `--max-findings`, `--severity`, `--json`; fails closed on errors, empty filters, or 0 scanned)
- [`scripts/eval-routing.mjs`](scripts/eval-routing.mjs) & [`scripts/eval-score.mjs`](scripts/eval-score.mjs) — Zero-dependency Tier 2 TF-IDF routing/collision ratchet (`evals/routing.json`) and offline integrity/recall/`inputs_sha256` stale-hash scorer (`--results`, `--expected-sha256`, `--json`)
- [`scripts/test-guards.mjs`](scripts/test-guards.mjs) — Automated test suite (Windows + extra POSIX shim check on Linux/macOS) covering command/floor/memory/second-opinion/context-nudge/quality-gate/eval guards, ADR-0001 brand assets, version parity, `#anchor` slugs, YAML scalars, artifact paths, and secret-redaction contracts
- `references/` — [`compaction-protocol.md`](references/compaction-protocol.md), [`boundary-gates.md`](references/boundary-gates.md), [`horizon-map-template.md`](references/horizon-map-template.md), [`domain-modeling-guide.md`](references/domain-modeling-guide.md), [`coding-standards-template.md`](references/coding-standards-template.md), [`constraints-template.md`](references/constraints-template.md), [`writing-for-agents.md`](references/writing-for-agents.md), [`review-resolution.md`](references/review-resolution.md), [`eval-protocol.md`](references/eval-protocol.md), [`deepening-and-design.md`](references/deepening-and-design.md), [`pr-template.md`](references/pr-template.md)

---

## Cross-Family Runner Examples (`second-opinion.mjs`)

Any preset model or reasoning effort can be overridden with `--model <id>` and `--effort <level>`:

```bash
# Everyday branch diff review on OpenAI Codex (gpt-6.2-sol @ medium, 500k context)
node scripts/second-opinion.mjs --preset diff --base main

# Hard bug or architecture critique (gpt-6.3-astra @ medium/high)
node scripts/second-opinion.mjs --preset deep --effort medium --file docs/design.md --prompt "Find unstated assumptions and simpler designs."

# Visual / UI screenshot QA (gpt-6.1-terra @ medium)
node scripts/second-opinion.mjs --preset visual --image screenshot.png --prompt "Audit visual hierarchy, clipping, alignment, contrast, broken UI states, legibility at target feed/viewport display scale, and claim-vs-evidence copy accuracy."

# Surgical low-quota Claude check (claude-sonnet-5-5-medium, strict 16 KiB cap)
node scripts/second-opinion.mjs --preset claude-fast --file src/core/billing.ts --prompt "Check invariant violations."

# Inspect resolved command & payload bytes without spending quota
node scripts/second-opinion.mjs --preset diff --base main --dry-run
```

---

## Acknowledgments

All skills, subagents, and zero-dependency guard scripts in `kaira-kit` are authored, rewritten, and maintained by Mika Odell / Kaira Systems for Google Antigravity and deterministic CI workflows. The architectural patterns and workflow ideas were inspired by and adapted from nine open-source repositories:

- [`mattpocock/skills`](https://github.com/mattpocock/skills) — Frontier grilling, domain modeling (`GLOSSARY.md` / ADRs), seam-based TDD, two-axis code review, and Level 2 retrospectives
- [`cursor/plugins` (`pstack`)](https://github.com/cursor/plugins) — `no-prose` claim classification, `no-comments`, and structured debugging loops
- [`google/elephant-goldfish-model`](https://github.com/google/elephant-goldfish-model) — Fresh-context (*Goldfish*) review isolation and TRIZ architectural critique
- [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills) — Specification-first engineering and agent-first CLI ergonomics
- [`google-research/harness2`](https://github.com/google-research/harness2) — Recursive agent harnessing and iterative skill/harness evolution
- [`neon-solutions/copybook`](https://github.com/neon-solutions/copybook) — Minimal, verifiable agent documentation
- [`davidondrej/skills`](https://github.com/davidondrej/skills) — Cross-model review discipline
- [`ayghri/i-have-adhd`](https://github.com/ayghri/i-have-adhd) — Presentation-only action-first, low-friction human output rules
- [`DeadInternetStudios/100x-engineer-skill`](https://github.com/DeadInternetStudios/100x-engineer-skill) — Must-not-break boundary/refusal checks, explicit finding triage, and reversible auto-decide/park ergonomics

---

## Security & License

- Contribution rules, AI disclosure, and support triage follow [`kairasystems/.github`](https://github.com/kairasystems/.github/blob/main/CONTRIBUTING.md) (`AI_POLICY.md`, `SUPPORT.md`, `CODE_OF_CONDUCT.md`).
- Report vulnerabilities privately per [SECURITY.md](SECURITY.md).
- Licensed under [MIT](LICENSE) © 2026 Mika Odell / [Kaira Systems](https://github.com/kairasystems).

*Built by Kaira Systems — 100% MIT open source. Selective architecture reviews & deterministic engineering collaborations: contact@kairasystems.fi*
