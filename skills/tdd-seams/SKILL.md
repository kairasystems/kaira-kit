---
name: tdd-seams
description: "Build features, fix bugs, and design deep modules via vertical-slice red-green TDD at agreed seams. Applies whenever implementing logic, tests, or behavior changes, even when pasted inline."
---

# Deep-Module Seam TDD

## Architecture Discipline
- **Deep modules:** Rich behavior behind a small public seam; delete shallow pass-through wrappers (`1 adapter = hypothetical seam; 2 adapters = real seam`).
- **Boundaries & types:** Validate untrusted inputs at boundaries, make illegal states unrepresentable, keep business logic pure with injected I/O.
- **Stateful / money / billing / quota logic:** Name the 1 must-not-break invariant, test boundary values (`0`, negative, fractional, past-limit), and assert explicit error/refusal behavior.
- **Domain boundary gates:** If touching simulation parity, FFI, schemas, or parsers, apply [boundary-gates.md](../../references/boundary-gates.md).

## Human-Near-the-Loop Vertical-Slice Loop
1. **Seam gate:**
   - `IF` seams/contracts are already locked in a spec, plan, or repo convention -> proceed autonomously and log the seam in 1 line.
   - `IF` introducing a new public/irreversible seam or ambiguous contract -> propose 1-line seam (catches / misses) and confirm first.
2. **Red gate (MANDATORY):** Write 1 behavioral test at the public seam using an independent expected value (derive boundary mocks from real types or recorded contracts, never memory) and observe it fail before editing production code.
3. **Minimal green:** Write minimal code to pass that slice, then repeat vertically one slice at a time. Follow the repo's test policy for full-suite timing; when deferred to CI or explicit request, report which focused checks ran and why the full suite was deferred.
4. **Wide mechanical refactors:** Sequence as `expand -> migrate in green batches -> contract`.
5. **Marathon checkpoint & handoff:**
   - Every 2–3 green slices, emit a pre-filled `/compact` checkpoint ([compaction-protocol.md](../../references/compaction-protocol.md)) so long sessions stay sharp.
   - Defer branch consolidation to [simplify-work](../simplify-work/SKILL.md) and pre-merge review to [two-axis-review](../two-axis-review/SKILL.md).
