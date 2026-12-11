---
name: tdd-seams
description: "Build features, fix bugs, and design deep modules via vertical-slice red-green TDD at agreed seams. Applies whenever implementing logic, tests, or behavior changes, even when pasted inline."
---

# Deep-Module Seam TDD

Design **deep modules** (rich behavior behind a small interface) and build in **vertical slices** at pre-agreed seams.

## 1. Architecture Vocabulary & Discipline

Use these terms precisely: **module**, **interface**, **depth**, **seam**, **adapter**, **leverage**, **locality**.
- **Deletion test:** If deleting a module makes complexity vanish, it was a shallow pass-through.
- **The interface is the test surface:** Test through the public seam, never internals.
- **One adapter = hypothetical seam; two adapters = real seam.**
- **Type discipline:** Make illegal states unrepresentable; validate untrusted data at boundaries; keep business logic pure and inject I/O dependencies.
- **Must-not-break contract (stateful / money / billing / quota logic):** Name the 1 invariant that must never break, test boundary values (`0`, negative, fractional, past-limit), and assert explicit refusal behavior (throw or explicit error — never a silent no-op).
- **Simulation / cross-platform parity:** Verify deterministic snapshot/replay and Windows/WSL parity before closing any simulation gate.

## 2. Vertical-Slice Red-Green Loop

1. **Agree seams first:** Propose the public seam(s) under test (1 line each: what it catches and misses) and confirm with the user.
2. **Red before green:** Write ONE failing behavioral test at that seam using an independent expected value (never recompute the code's own logic).
3. **Minimal green:** Write only enough code to pass that test. Repeat one vertical slice at a time.
4. **Defer refactoring** to post-build consolidation (`simplify-work`) or review (`two-axis-review`); keep red-green cycles tight.
5. **Wide refactor exception:** When a mechanical rename/retype hits many call sites, sequence it as **expand -> migrate in green batches -> contract**.

## 3. Common Rationalizations

| Excuse | Reality |
|---|---|
| "The fix is obvious, skip the failing test" | Write the failing test first, watch it fail, then fix. |
| "I'll write all tests first, then implement" | Horizontal slicing tests imagined shapes; work one vertical slice at a time. |
| "I'll mock internal helpers to unit test" | Implementation-coupled tests break on refactors; test at the public seam. |
| "I'll add tests after it works" | Post-hoc tests rationalize the implementation instead of specifying behavior. |
| "I'll stub the boundary response from memory" | **Mock drift:** mocks returning or throwing shapes the real dependency never would create false greens; derive boundary mocks from recorded responses, official types/docs, or contract tests. |
