---
name: tdd-seams
description: >-
  Build features, fix bugs, add unit or integration tests, and design deep modules using
  vertical-slice red-green TDD at agreed seams. Applies whenever implementing logic,
  writing tests, or changing behavior even when a function or bug is pasted inline and
  the fix looks obvious; writes the failing test first and changes code second.
---

# Deep-Module Seam TDD

Design **deep modules** (rich behavior behind a small interface) and build in **vertical slices** at pre-agreed seams.

## 1. Architecture Vocabulary & Discipline

Use these terms precisely: **module**, **interface**, **depth**, **seam**, **adapter**, **leverage**, **locality**.
- **Deletion test:** If deleting a module makes complexity vanish, it was a shallow pass-through.
- **The interface is the test surface:** Test through the public seam, never internals.
- **One adapter = hypothetical seam; two adapters = real seam.**
- **Type discipline:** Make illegal states unrepresentable; validate untrusted data at boundaries; keep business logic pure and inject I/O dependencies.

## 2. Vertical-Slice Red-Green Loop

1. **Agree seams first:** Propose the public seam(s) under test (1 line each: what it catches and misses) and confirm with the user.
2. **Red before green:** Write ONE failing behavioral test at that seam using an independent expected value (never recompute the code's own logic).
3. **Minimal green:** Write only enough code to pass that test. Repeat one vertical slice at a time.
4. **Defer refactoring** to review (`two-axis-review`); keep red-green cycles tight.
5. **Wide refactor exception:** When a mechanical rename/retype hits many call sites, sequence it as **expand -> migrate in green batches -> contract**.

## 3. Common Rationalizations

| Excuse | Reality |
|---|---|
| "The fix is obvious, skip the failing test" | Write the failing test first, watch it fail, then fix. |
| "I'll write all tests first, then implement" | Horizontal slicing tests imagined shapes; work one vertical slice at a time. |
| "I'll mock internal helpers to unit test" | Implementation-coupled tests break on refactors; test at the public seam. |
| "I'll add tests after it works" | Post-hoc tests rationalize the implementation instead of specifying behavior. |
