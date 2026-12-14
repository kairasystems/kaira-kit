---
name: grill-domain
description: "Click-first frontier interview with inline GLOSSARY.md modeling, scenario testing, verbatim ADRs, and optional throwaway prototypes."
disable-model-invocation: true
---

# Grill & Domain Model

## Preparation
1. Read `GLOSSARY.md` (or `GLOSSARY-MAP.md`) and relevant `docs/adr/*.md`.
2. Dispatch `research` subagents (`Model="flash"`) for codebase facts; ask the user ONLY what code/docs cannot answer.
3. Consult [domain-modeling-guide.md](../../references/domain-modeling-guide.md) when splitting glossaries, scenario-testing contested names, writing/superseding ADRs, or spinning up throwaway prototypes.

## Human-Near-the-Loop Frontier Loop
- Map unsettled decisions as a design tree; ask ONLY unresolved `🔴 Decide carefully` (hard to reverse / real trade-off) and `🎨 Your call` (product/UX taste) items in rounds of 1–4 questions.
- **Auto-decide reversible trivia:** Settle `🟡 Check` and `🟢 Skim` choices autonomously (`Auto-decided: X -> Y. Override if needed.`). Park tangents in 1 line (`Parked: <topic>`).
- **Click-first UI (`ask_question`):**
  - 1 short sentence per question, zero preamble.
  - Put `(Recommended)` first with a 1-line rationale/trade-off inside the option.
  - Bundle any remaining `🟢` confirmations into 1 click; allow deferring stuck items on the frontier.
- **Plain-text fallback** (only if no picker tool exists): `🔴 Q1 — **<title>**: <1-sentence question>` + `➡️ <recommended> — <1-line why>`.
- Switch to 1 question per turn if the user asks to slow down on a crux decision.

## DONE_WHEN & Handoff
- `DONE_WHEN`: `0` open `🔴`/`🎨` frontier items AND user explicitly confirms shared understanding.
- Update `GLOSSARY.md` / verbatim ADR inline if decisions warrant them.
- If the interview ran long, emit a pre-filled `/compact` block ([compaction-protocol.md](../../references/compaction-protocol.md)) to drop Q&A chatter before coding.
- Hand off to [tdd-seams](../tdd-seams/SKILL.md) (or installed multi-phase spec pipeline; optionally `invoke_subagent(TypeName="kaira-inventive-catalyst", Model="pro")`).
