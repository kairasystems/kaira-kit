# Domain Modeling & Prototyping Guide

Consult only when updating `GLOSSARY.md`, resolving contested terms, writing/superseding ADRs, or spinning up throwaway prototypes.

## Glossary Rules (`GLOSSARY.md` / `GLOSSARY-MAP.md`)
- Start with one `GLOSSARY.md` (count bounded contexts, not packages); create lazily if absent.
- Split with `GLOSSARY-MAP.md` only when the same word holds distinct valid meanings in separate bounded contexts.
- Challenge overloaded or fuzzy terms immediately and keep glossary entries strictly free of implementation details.
- **Qualify generic nouns:** When a generic noun (`action`, `event`, `status`, `type`) would mean two things in one bounded context, qualify it with its owner (`Message Action`, not `Action`); leave it bare across contexts.

## Scenario Testing for Contested Names
- Before locking a contested domain term, build a 5–7 sentence table testing candidate names against real usage scenarios.

## Verbatim ADRs (`docs/adr/NNNN-slug.md`)
- Offer an ADR **only** when all 3 hold: (1) hard to reverse, (2) surprising without context, (3) real trade-off.
- Record only the actual decision concisely without speculative fluff.
- **Superseding (Archiving ADRs):** When code moves on from an ADR, write a new ADR listing the superseded record, archive the old ADR into `docs/adr/superseded/` with `Status: Superseded by ADR-NNNN` (or run `doc-guard adr supersede <id>` when `kaira-doc` is installed), and keep both records linked rather than deleting accepted ADRs.
- **Rejection provenance:** Never attribute a rejected option to another person without linking their issue/PR (`Rejected by author: [technical rationale]` records the author's own trade-off without an external link).

## Throwaway Prototypes
- When UI feel or state dynamics cannot be settled on paper, spin up 2–3 contrasting throwaway prototypes on a `prototype/<name>` branch (or real-app `?variant=` renders guarded by `NODE_ENV !== 'production'`, using only real components/tokens) to compare side by side. Keep the `prototype/<name>` branch out of `main` as reference rather than merging prototype shortcuts (cherry-pick only verified production slices).
