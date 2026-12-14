---
name: cross-family-review
description: "Read-only cross-family second-opinion reviews via OpenAI Codex CLI (gpt-6.2-sol, gpt-6.3-astra, gpt-6.1-terra, gpt-6-luna) or 16 KiB-capped Antigravity Claude."
disable-model-invocation: true
---

# Cross-Family Review (OpenAI Codex + Low-Quota Claude)

Code natively in Antigravity on Gemini 4, then pull a **different model family** strictly for read-only verification, blind-spot detection, or visual QA without wasting quota on heavy reasoning tiers.

Always invoke via the deterministic wrapper script (`scripts/second-opinion.mjs`) so calls stay read-only, skip heavy Codex desktop plugins (`--ignore-user-config --ephemeral`), never hang on open stdin, block accidental `ultra` burn, and enforce a 16 KiB input cap on Claude.

## Escalation Ladder (Cheapest Cross-Family Signal First)

| Preset | Provider & Quota | Model | Effort | Context / Cap | Best For |
|---|---|---|---|---|---|
| `fast` | OpenAI Codex | `gpt-6.2-sol` | `low` | 500k ctx | Rapid second opinion on small diffs or clear modules |
| `diff` *(default)* | OpenAI Codex | `gpt-6.2-sol` | `medium` | 500k ctx | Everyday branch/PR diff review (inline single-turn, incl. untracked files) |
| `deep` | OpenAI Codex | `gpt-6.3-astra` | `high` *(or `--effort medium`)* | 272k ctx | Hard bugs, concurrency, architecture critique, blind doubt |
| `visual` | OpenAI Codex | `gpt-6.1-terra` | `medium` *(or `--effort low`)* | 500k ctx | UI / screenshot / layout QA via `--image <png>` |
| `triage` | OpenAI Codex | `gpt-6-luna` | `low` | 272k ctx | Ultra-cheap bulk read-only sanity checks |
| `claude-fast` | Antigravity Claude | `claude-sonnet-5-5-medium` | `medium` | 16 KiB cap | Focused Claude second opinion on critical contracts/diffs |
| `claude-deep` | Antigravity Claude | `claude-sonnet-5-5-high` | `high` | 16 KiB cap | Deep spec/architecture/subtle logic review from Claude |
| `claude-opus` | Antigravity Claude | `claude-opus-5-5-medium` | `medium` | 16 KiB cap | Rare tie-breaker when Gemini & Codex disagree on high-stakes design |

## Commands

Default `<PLUGIN_ROOT>` after `agy plugin install`: `~/.gemini/config/plugins/kaira-kit` (Windows PowerShell: `$env:USERPROFILE\.gemini\config\plugins\kaira-kit`).

1. **Everyday branch diff review on OpenAI quota (`gpt-6.2-sol` @ `medium`):**
   ```bash
   node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset diff --base main
   ```
2. **Uncommitted working-tree review (fast, `gpt-6.2-sol` @ `low`):**
   ```bash
   node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset fast --uncommitted
   ```
3. **Deep architecture / blind-doubt critique (`gpt-6.3-astra` @ `medium` or `high`):**
   ```bash
   node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset deep --effort medium --file docs/designs/feature.md --prompt "Adversarial review: find unstated assumptions, failure modes, and simpler designs."
   ```
4. **Visual / UI screenshot QA (`gpt-6.1-terra` @ `medium`):**
   ```bash
   node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset visual --image path/to/screenshot.png --prompt "Audit visual hierarchy, clipping, alignment, contrast, broken UI states, legibility at target feed/viewport display scale, and claim-vs-evidence copy accuracy (flag any wording stronger than what the product/tool proves)."
   ```
5. **Surgical low-quota Claude second opinion (`claude-sonnet-5-5-medium`, max 16 KiB):**
   ```bash
   node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset claude-fast --file src/core/billing.ts --prompt "Check invariant violations and subtle edge cases."
   ```
6. **Dry-run check (verify exact model/effort/payload bytes before spending quota):**
   ```bash
   node "<PLUGIN_ROOT>/scripts/second-opinion.mjs" --preset deep --file docs/designs/feature.md --dry-run
   ```

## Hard Rules

- **Never use `ultra` for sub-reviews:** Codex `ultra` triggers automatic task delegation and multiplies quota burn while Antigravity already orchestrates. The wrapper blocks `--effort ultra` unless `--allow-ultra` is passed.
- **Keep Claude inputs surgical:** Never dump full repos or giant diffs into Claude. Extract ONLY the contract + target file/diff (<= 16 KiB). Use Codex `gpt-6.2-sol` (500k ctx) when reviewing large diffs.
- **Read-only only:** Second-opinion calls never edit files. Reconcile findings in Antigravity (`Valid + actionable` vs `Trade-off` vs `Noise`), then apply fixes and verify tests in your primary Gemini 4 session.
