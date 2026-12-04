# Coding Standards

> Read during **review** (`two-axis-review`), not loaded into every implementation turn.
> **Rule:** Keep ONLY genuine judgement calls here. Any mechanical rule (imports, banned APIs, formatting, file placement) belongs in a linter, type rule, or CI check instead.

## 1. Naming & Domain Vocabulary
- Match terms in `GLOSSARY.md`; never invent synonyms for core domain concepts.
- Name functions and tests after observable behavior, not internal mechanics.

## 2. Module Depth & Seams
- Prefer deep modules (rich behavior behind a small interface) over shallow pass-through wrappers.
- Validate untrusted external data at system boundaries; trust internal typed structures.

## 3. Error & State Semantics
- Never swallow errors with empty `catch` blocks or silent fallbacks; surface actionable context.
- Keep business logic pure where practical; inject I/O dependencies at the seam.

## 4. Comments
- Code should explain *what* and *how*; comments are allowed only for external constraints or non-obvious *why* (never narrate code or leave workaround alibis).
