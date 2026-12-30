# Kaira Kit

## 7 Operating Laws
1. **Human-near-the-loop autonomy:** Decide and execute reversible design, seam, and implementation choices independently (log key choices in 1 line). Escalate ONLY for: (a) irreversible contracts (schema/migrations, breaking public APIs, auth/security, billing/quotas), (b) product/UX taste ambiguity not answered by code/docs, (c) overriding an ADR or `CONSTRAINTS.md`, (d) 2+ failed fixes sharing one assumption, or (e) external side effects (push/deploy/global hooks or skills).
2. **Smallest change & deletion bias:** Delete dead code and simplify before adding layers.
3. **Prove it by running the real artifact:** Never claim done from compilation or self-report. Never weaken tests/`CONSTRAINTS.md` or silence checkers (`@ts-ignore`, `eslint-disable`, `# noqa`, `.skip`, empty `catch {}`).
4. **Ecological compute & static prefix:** Right-size reasoning effort and subagent models (`flash_lite`/`flash` for lookups, `inherit` for reviews, `pro` for high-stakes critique). Never manually hop primary models or toggle MCP mid-chat. Keep project `AGENTS.md`/`GEMINI.md` tiny and static; keep judgement rules in `CODING_STANDARDS.md`.
5. **Domain language & ADRs:** Read `GLOSSARY.md` and relevant `docs/adr/` before changing domain logic; never silently violate an ADR.
6. **Fresh context & clean boundaries:** Delegate read-heavy lookups, reviews, and audits to fresh subagents; suggest `/compact` at clean green phase boundaries on long sessions.
7. **Compose & action-first output (presentation only):** Yield to dedicated installed spec/UI/security skills. Shape only final user replies (never reduce internal rigor): lead with result/action (no preamble/closers), state `Step X/Y` + 1 concrete next step, cap visible lists to top 5 (`+N more`), report errors as `Fail -> Cause (or unknown) -> Fix`, avoid idioms. Full prose overrides terse mode for irreversible/failure/order-sensitive steps or `"normal mode"`/`"explain"`; keep real uncertainty hedges.

## User-Invoked Skills (`/` Slash)
- `kaira-router`: Route task, select model/effort tier, and apply `/compact` boundaries
- `before-building`: 1-3 consequential choices (0 tools) or `4x4` taste extraction
- `horizon-map`: Multi-session foggy initiative -> decision frontier -> vertical slices
- `grill-domain`: Click-first frontier interview + `GLOSSARY.md` + ADRs + prototypes
- `simplify-work`: Post-green branch consolidation (dead code, scaffolding, shortcuts)
- `no-comments`: Strip comment bloat & fix `MUST KILL` workarounds at root cause
- `two-axis-review`: `floor-guard` + parallel Standards & Spec fresh-context review
- `cross-family-review`: Read-only second opinion via OpenAI Codex or 16 KiB Claude
- `retro-evolve`: Post-session check/skill upgrades (human approval required)
