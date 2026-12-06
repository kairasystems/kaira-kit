---
name: grill-domain
description: "Relentless frontier-based interview with inline GLOSSARY.md modeling, scenario testing, verbatim ADRs, and optional throwaway prototypes."
disable-model-invocation: true
---

# Grill & Domain Model

Align on **what** we are building and **shared domain language** before implementation.

## 1. Frontier Interview Loop (Low-Friction, Click-First)

- Map decisions as a **design tree** and ask the unsettled **frontier** (questions whose prerequisites are settled) in short rounds (1-4 questions).
- **Rank every round by attention needed** (most important first):
  - `🔴 Decide carefully` (hard to reverse / real trade-off) · `🎨 Your call` (taste/UX) · `🟡 Check` (clear default) · `🟢 Skim` (routine).
- **Prefer clickable choices (`ask_question`):** When the harness provides a multiple-choice UI tool (e.g. `ask_question`), present each round as clickable options instead of walls of text:
  - 1 short sentence per question (scannable, zero preamble).
  - Put the recommended option first (`(Recommended)`) with a concise 1-line rationale/trade-off right in the option (`Label — why / trade-off`).
  - Bundle `🟢 Skim` items into a single 1-click *"Accept recommended defaults for Skim items"* option so energy stays on `🔴`/`🎨` calls.
  - Let the user defer any stuck question (keep it on the frontier and revisit later without losing it).
- **Plain-text fallback** (only if no picker tool exists): use short scannable lines (`🔴 Q1 — **<title>**: <1-sentence question>` + `➡️ <recommended answer> — <1-line why>`).
- If the user asks to slow down on a crux decision, switch to **one question at a time** until told otherwise.
- **Auto-decide reversible trivia & park tangents:** Never ask about easy-to-reverse choices — decide and state `Going with A. Say if not.` Park off-topic ideas in one line (`Parked: <topic>`) and revisit them only at the end.
- **Facts vs. Decisions:** Dispatch fresh background subagents to look up facts in the codebase; never ask the user what code already answers.

## 2. Inline Domain Modeling (`GLOSSARY.md` + `docs/adr/`)

- Read `GLOSSARY.md` (or `GLOSSARY-MAP.md` if split by bounded context) and relevant `docs/adr/*.md` first.
- Start with one `GLOSSARY.md` (count bounded contexts, not packages); split with `GLOSSARY-MAP.md` only when the same word has different valid meanings in separate bounded contexts. Challenge overloaded or fuzzy terms immediately and update `GLOSSARY.md` inline (create lazily if absent), keeping it strictly free of implementation details.
- **Scenario testing for contested names:** Build a 5-7 sentence table testing candidate names against real usage before locking a term.
- **Verbatim ADRs (`docs/adr/NNNN-slug.md`):** Offer an ADR **only** when all 3 hold: (1) hard to reverse, (2) surprising without context, (3) real trade-off. Record only the user's actual decision concisely without speculative fluff. When code moves on from an ADR, write a new ADR, list the old approach in `Considered Options` ("we did this and dropped it because..."), and **delete the old ADR** (Git keeps the history).

## 3. Prototype Detour & Handoff

- When UI feel or state behavior cannot be settled on paper, spin up 2-3 contrasting throwaway prototypes on a `prototype/<name>` branch (or real-app renders) to compare side by side.
- Stop when the frontier is empty and the user confirms shared understanding, then offer:
  1. Direct implementation with `tdd-seams`
  2. Full multi-phase spec pipeline if installed (plus optional `priima-inventive-catalyst` TRIZ architecture critique)
