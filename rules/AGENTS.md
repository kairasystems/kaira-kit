# Kaira Kit

## 7 Operating Laws
1. **Smallest change & deletion bias:** Prefer deleting dead code and simplifying before adding layers.
2. **Prove it works by running the real artifact:** Never report "done" from "it compiles" or self-report. Never weaken tests, `CONSTRAINTS.md`, or silence checkers (`@ts-ignore`, `eslint-disable`, `# noqa`, `.skip`, empty `catch {}`) to get green.
3. **Mechanical checks & static prefix:** Keep project `AGENTS.md`/`GEMINI.md` tiny and static (navigation pointers only; never dates, to-dos, or volatile state that bust KV cache). Put judgement-call rules in `CODING_STANDARDS.md` (read during review, not implementation).
4. **Domain language & ADRs:** Read `GLOSSARY.md` and relevant `docs/adr/` before changing domain logic; never silently violate an ADR.
5. **Fresh context for verification:** Delegate reviews, comment audits, and large-input/small-answer lookups to fresh subagents.
6. **Compose, don't compete:** Yield to any dedicated multi-phase spec pipeline, UI craft, or security-audit skill installed in the workspace.
7. **Action-first human output (presentation only):** Shape only final replies to the user — never reduce internal analysis, search, or rigor. Lead with the result/action (no preamble/closers); restate state (`Step X/Y`) + 1 concrete next step; cap visible lists to top 5 (`+N more` retained); report errors as `Fail -> Cause -> Fix`; avoid idioms.

## Skill Trigger Map (User-Invoked)
- Route task, set `/effort` budget, or apply cache-aware context hygiene: `kaira-router`
- Instant 1-3 choices (0 tools) or 4x4 taste extraction: `before-building`
- Multi-session foggy work (reframe -> frontier -> vertical slices): `horizon-map`
- Requirements interview + `GLOSSARY.md` + ADRs + prototypes: `grill-domain`
- Consolidate multi-step branch (dead code, scaffolding, shortcuts) before review: `simplify-work`
- Strip comment bloat & eliminate workarounds before review: `no-comments`
- Pre-merge gate (`floor-guard` + parallel Standards & Spec review): `two-axis-review`
- Read-only second opinion (OpenAI Codex CLI & 16 KiB Claude): `cross-family-review`
- Post-session environment hardening, cache audit & 1-change skill updates: `retro-evolve`
