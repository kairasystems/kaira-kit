# Priima Engineering Kit (`priima-kit`)

**Deterministic anti-cheating guards, cross-family second-opinion reviews, and high-rigor TDD workflows for Google Antigravity.**

Prompt-only AI coding rules fail silently: agents add `@ts-ignore`, `.skip` failing tests, swallow errors in empty `catch {}` blocks, or tunnel-vision inside a single model family. `priima-kit` pairs lean, on-demand engineering skills with **executable Node.js guardrails**, **automated tests**, and **read-only cross-family verification** (OpenAI Codex CLI + quota-capped Claude).

---

## Why `priima-kit`?

- **Mechanical checks beat prose:** Ships with `command-guard.mjs` (`PreToolUse` hook), `floor-guard.mjs` (diff-scoped anti-cheating gate), and `second-opinion.mjs` (cross-family runner), backed by `39` automated assertions in `scripts/test-guards.mjs`.
- **Zero background bloat:** User-invoked slash skills load **0 tokens** until called; always-on `rules/AGENTS.md` stays under **2 KB**.
- **Cross-family blind-spot detection without quota burn:** Runs primary work on Gemini 4, then pulls read-only second opinions from OpenAI Codex (`gpt-6.2-sol`, `gpt-6.2-astra`, `gpt-6.1-terra`) or quota-capped Claude (`claude-sonnet-5-5`, `16 KiB` cap) while blocking `ultra` delegation by default.
- **Composable by design:** Plays cleanly alongside `egm-planf3-pipeline` (full 5-phase spec-to-XML builds), `impeccable` (UI craft), and `security-audit`.

---

## Quick Start (30 Seconds)

```bash
# 1. Clone and run the self-test suite (requires Node >= 18 and git)
git clone https://github.com/kairasystems/priima-kit.git
cd priima-kit
node scripts/test-guards.mjs

# 2. Validate strict plugin manifest & install into Antigravity
agy plugin validate . --strict
agy plugin install .
agy plugin list
```

---

## End-to-End Workflow

```text
/before-building  ──>  /grill-domain  ──>  [tdd-seams (single session) OR egm-planf3-pipeline (5-phase XML)]
(0 tools / 4x4)        (GLOSSARY + ADR)    + constraints-guard + diagnose-loop + doubt-interrogate
                                           + [PreToolUse: command-guard.mjs]
                                                               │
                                                               v
/no-comments  ──>  /two-axis-review  ──>  cross-family-review  ──>  /retro-evolve
(Comment Sicko)    (floor-guard +          (Codex / Claude           (Level 2: INV/DOM ->
                    Standards || Spec)      read-only 2nd opinion)    ratcheted checks & 1-change skills)
```

---

## What's Inside

### 11 Skills (`skills/`)

- **User-invoked (`disable-model-invocation: true`, 0 background token cost):**
  - `priima-router` — Task router + 5-step Phase Boundary context-hygiene decision tree
  - `before-building` — Instant 1–3 consequential choices filter (0 tools) or `4x4` taste extraction
  - `grill-domain` — Frontier interview + `GLOSSARY.md` / `GLOSSARY-MAP.md` + scenario testing + verbatim ADRs + throwaway prototypes
  - `no-comments` — Comment bloat removal and `MUST KILL` workaround root-cause audit (`priima-comment-sicko`)
  - `two-axis-review` — `floor-guard.mjs` + parallel Standards & Spec review (`Freq x Impact`, including untracked files) + optional Cross-Family axis
  - `retro-evolve` — Level 2 post-session learning loop (`INV`/`DOM` audit, `no-prose` claim classification, ratcheted checks, 6-month skill filter)
- **Model-invoked (on demand):**
  - `constraints-guard` — `CONSTRAINTS.md` quality bar, `floor-guard.mjs` enforcement, and official-doc verification
  - `tdd-seams` — Deep modules + vertical-slice Red-Green TDD at agreed seams
  - `diagnose-loop` — 6-phase debugging loop (mandatory failing repro command before theorizing)
  - `doubt-interrogate` — Blind doubt (`CLAIM -> EXTRACT -> DOUBT -> RECONCILE`), executed `/interrogate`, `decisions`, and `risky-changes`
  - `cross-family-review` — Read-only second opinions via OpenAI Codex (`gpt-6.2-sol`, `gpt-6.2-astra`, `gpt-6.1-terra`, `gpt-6-luna`) and `16 KiB`-capped Claude (`claude-sonnet-5-5`, `claude-opus-5-5`)

### 4 Fresh-Context Subagents (`agents/`)

- `priima-comment-sicko` — Strips comment bloat and flags workarounds with `MUST KILL`
- `priima-standards-reviewer` — Axis 1: `CODING_STANDARDS.md` + 12 Fowler code smells (`Freq x Impact`)
- `priima-spec-reviewer` — Axis 2: Spec compliance, missing requirements, and scope creep
- `priima-inventive-catalyst` — TRIZ-based Goldfish architecture critic for breaking false compromises

### Hook, Deterministic Scripts & Templates

- `hooks.json` + `scripts/command-guard.mjs` — `PreToolUse` safety hook blocking catastrophic shell commands (`rm -rf /`, `git push --force`, `DROP DATABASE`, `curl | sh`)
- `scripts/floor-guard.mjs` — Diff-scoped anti-cheating gate catching `@ts-ignore`, `eslint-disable`, `# noqa`, `.skip`, empty `catch {}`, and loosened `CONSTRAINTS.md` thresholds (without leaking secret values)
- `scripts/second-opinion.mjs` — Read-only cross-family runner with `--dry-run`, `ultra` guard, inline diff+untracked extraction, and `16 KiB` Claude quota cap
- `scripts/test-guards.mjs` — Automated test suite (`39` assertions) covering all three scripts
- `references/` — `coding-standards-template.md`, `constraints-template.md`, `writing-for-agents.md`

---

## Cross-Family Runner Examples (`second-opinion.mjs`)

```bash
# Everyday branch diff review on OpenAI Codex (gpt-6.2-sol @ medium, 500k context)
node scripts/second-opinion.mjs --preset diff --base main

# Hard bug or architecture critique (gpt-6.2-astra @ medium/high)
node scripts/second-opinion.mjs --preset deep --effort medium --file docs/design.md --prompt "Find unstated assumptions and simpler designs."

# Visual / UI screenshot QA (gpt-6.1-terra @ medium)
node scripts/second-opinion.mjs --preset visual --image screenshot.png --prompt "Audit layout, clipping, contrast, and broken UI states."

# Surgical low-quota Claude check (claude-sonnet-5-5-medium, strict 16 KiB cap)
node scripts/second-opinion.mjs --preset claude-fast --file src/core/billing.ts --prompt "Check invariant violations."

# Inspect resolved command & payload bytes without spending quota
node scripts/second-opinion.mjs --preset diff --base main --dry-run
```

---

## Acknowledgments

`priima-kit` synthesizes and adapts engineering patterns from seven open-source agent skill and harness repositories:

- [`mattpocock/skills`](https://github.com/mattpocock/skills) — Frontier grilling, domain modeling (`GLOSSARY.md` / ADRs), seam-based TDD, two-axis code review, and Level 2 retrospectives
- [`cursor/plugins` (`pstack`)](https://github.com/cursor/plugins) — `no-prose` claim classification, `no-comments`, and structured debugging loops
- [`google/elephant-goldfish-model`](https://github.com/google/elephant-goldfish-model) — Fresh-context Goldfish review isolation and TRIZ architectural critique
- [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills) — Specification-first engineering and agent-first CLI ergonomics
- [`google-research/harness2`](https://github.com/google-research/harness2) — Fail-closed deterministic verification loops
- [`neon-solutions/copybook`](https://github.com/neon-solutions/copybook) — Minimal, verifiable agent documentation
- [`davidondrej/skills`](https://github.com/davidondrej/skills) — Cross-model review discipline

---

## License

[MIT](LICENSE) © 2026 Mika Odell
