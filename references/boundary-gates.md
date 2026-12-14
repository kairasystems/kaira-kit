# Domain Boundary Gates (Disclosed Reference)

Load and enforce ONLY the section(s) matching the active task or diff.

## FFI / Native Bridges (`cdylib`, Host-Engine Bindings)
- Require an executed end-to-end host-engine smoke verification result before passing Spec review.

## Registries / Loaders / Schemas
- Require executed load-time validation evidence before passing Spec review:
  1. A malformed fixture is explicitly rejected at the load boundary.
  2. A valid control fixture passes.

## Recursive Parsers / Unpackers / AST Tree-Walkers
- Lock a multi-target fixture covering both **sibling** and **nested** targets and assert the complete expected output (never first-match-only checks).

## Simulation / Cross-Platform Parity
- Verify deterministic snapshot/replay behavior and Windows/WSL parity before closing any simulation gate.

## Multi-Page UI / Visual QA
- Before multi-page UI builds, lock surface polarity and design tokens (`DESIGN.md` or ADR).
- During screenshot/visual QA (`--preset visual`), audit: visual hierarchy, clipping, alignment, contrast, broken UI states, legibility at target viewport/feed display scale, and claim-vs-evidence copy accuracy (flag wording stronger than what the product proves).

## External Untrusted Ingestion (Skills, Prompts, Evolution Gates)
- Whenever skills, prompts, or evolution gates ingest external suggestions or untrusted artifacts, run explicit quarantine sanitization verification before evaluation or promotion.
