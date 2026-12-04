# Priima Engineering Kit

## 6 Operating Laws
1. **Smallest change & deletion bias:** Prefer deleting dead code and simplifying before adding layers.
2. **Prove it works by running the real artifact:** Never report "done" from "it compiles" or self-report. Never weaken tests, `CONSTRAINTS.md`, or silence checkers (`@ts-ignore`, `eslint-disable`, `# noqa`, `.skip`, empty `catch {}`) to get green.
3. **Mechanical checks beat prose:** Keep project `AGENTS.md` tiny (navigation pointers only). Put judgement-call rules in `CODING_STANDARDS.md` (read during review, not implementation).
4. **Domain language & ADRs:** Read `GLOSSARY.md` and relevant `docs/adr/` before changing domain logic; never silently violate an ADR.
5. **Fresh context for verification:** Delegate reviews, comment audits, and large-input/small-answer lookups to fresh subagents.
6. **Respect existing pipelines:** Compose with `egm-planf3-pipeline` (full Phase 1-5 spec-to-XML builds), `impeccable` (UI craft), and `security-audit` (deep security); never compete with them.

## Skill Trigger Map
- Route task or check phase boundary / context hygiene: `priima-router`
- Instant 1-3 consequential choices (no tools) or 4x4 taste extraction: `before-building`
- Clarify requirements + `GLOSSARY.md` + ADRs + throwaway prototypes: `grill-domain`
- Quality bar (`CONSTRAINTS.md`), `floor-guard`, or official-doc citations: `constraints-guard`
- Deep modules & vertical-slice seam TDD: `tdd-seams`
- Hard bugs or performance regressions (red loop before theorizing): `diagnose-loop`
- High-stakes assumptions, executed adversarial repros, or low-confidence audit: `doubt-interrogate`
- Strip comment bloat & eliminate workarounds before review: `no-comments`
- Pre-merge diff gate (`floor-guard` + parallel Standards & Spec review): `two-axis-review`
- Cross-family second opinion (OpenAI Codex CLI & low-quota Claude): `cross-family-review`
- Post-session environment hardening & Level 2 skill evolution: `retro-evolve`
