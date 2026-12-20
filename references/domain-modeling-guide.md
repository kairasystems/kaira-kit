# Domain Modeling & Prototyping Guide

Consult only when updating `GLOSSARY.md`, resolving contested terms, writing/superseding ADRs, or spinning up throwaway prototypes.

## Glossary Rules (`GLOSSARY.md` / `GLOSSARY-MAP.md`)
- Start with one `GLOSSARY.md` (count bounded contexts, not packages); create lazily if absent.
- Split with `GLOSSARY-MAP.md` only when the same word holds distinct valid meanings in separate bounded contexts.
- Challenge overloaded or fuzzy terms immediately and keep glossary entries strictly free of implementation details.

## Scenario Testing for Contested Names
- Before locking a contested domain term, build a 5–7 sentence table testing candidate names against real usage scenarios.

## Verbatim ADRs (`docs/adr/NNNN-slug.md`)
- Offer an ADR **only** when all 3 hold: (1) hard to reverse, (2) surprising without context, (3) real trade-off.
- Record only the actual decision concisely without speculative fluff.
- **Superseding:** When code moves on from an ADR, write a new ADR, list the old approach in `Considered Options` ("we did this and dropped it because..."), and **delete the old ADR** (Git preserves history).

## Throwaway Prototypes
- When UI feel or state dynamics cannot be settled on paper, spin up 2–3 contrasting throwaway prototypes on a `prototype/<name>` branch (or real-app `?variant=` renders guarded by `NODE_ENV !== 'production'`, using only real components/tokens) to compare side by side. Keep the `prototype/<name>` branch out of `main` as reference rather than merging prototype shortcuts (cherry-pick only verified production slices).
