# Deepening & Design-It-Twice Guide

Disclosed reference for refactoring shallow modules and designing high-leverage seams (`tdd-seams`, `simplify-work`, `horizon-map`).

## 1. Four Dependency Categories (Deepening)
Classify each dependency before choosing a seam or test double:
1. **In-process pure logic:** Keep direct; never mock.
2. **Local owned state/adapters** (SQLite, temp dir, in-memory store): Use real local instance or throwaway temp dir over mocks.
3. **Internal process boundaries** (subprocesses, workers, internal HTTP): Prefer real fake/recorded contract harness with injected I/O.
4. **External third-party services** (billing, email, remote APIs): Build an **SDK-style interface** returning realistic typed errors/timeouts; test the real adapter separately.

## 2. Replace, Don't Layer
- Deepen an existing module instead of wrapping it with a thin pass-through helper.
- Delete shallow unit tests coupled to deleted internals; keep behavioral tests at the deepened public seam.
- **Two-edit test judge:** A good test fails when you break the real behavior and stays green when you refactor internals without changing the contract. Pair every invariant test with one `"never happens"` refusal test.

## 3. Parallel `Design It Twice`
When a seam or data shape feels awkward or has irreversible blast radius:
1. Dispatch 2–4 fresh read-only subagents in parallel with **contrasting constraints** (e.g., simplest minimal API, zero-allocation/perf, strict extensibility/domain purity).
2. Apply the **distinct-lever rule**: two options varying only along one lever (where/who/when/how fast/how much/not at all) are one option — drop one.
3. Compare caller load (*30-second test: where does X come from, what can change X?*), state ownership (*one owner per state*), and failure handling; pick or synthesize one deep shape before writing code.
4. Offer an ADR if rejecting a tempting alternative whose rationale would otherwise be lost.
