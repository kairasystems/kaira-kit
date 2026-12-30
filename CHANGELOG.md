# Changelog

All notable changes to `kaira-kit` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.3.0] - 2026-12-30

### Added
- **Skills (zero-bg-token slash):** `skills/create-verify-harness/SKILL.md` (`Doctor/Launch/Drive/Evidence/Cleanup` + `features/` map + `audit`) and `skills/drift-report/SKILL.md` (read-only forward/reverse doc-vs-`HEAD` audit).
- **Compact modes:** `doubt-interrogate` Modes 5 (`blast-radius`) & 6 (`ground`/brake) and `before-building` Mode C (`sharpen`).
- **Agents:** `agents/kaira-comprehension-check.md` (*Paraphrase First*) and `agents/kaira-plan-reviewer.md` (zoom-out reuse + Zero-Decision Rule + `Create/Modify/Delete` allowlist).
- **References:** `review-resolution.md`, `eval-protocol.md`, `deepening-and-design.md`, `pr-template.md`; expanded `boundary-gates.md`, `compaction-protocol.md` (7-slot handoff), `writing-for-agents.md`, and fixed `domain-modeling-guide.md` prototype branch note.
- **Scripts & Evals:** `scripts/export-skills.mjs` (symlink-free multi-client exporter with `--check`), `scripts/eval-routing.mjs` + `evals/routing.json` (Tier 2 TF-IDF routing/collision ratchet), `scripts/quality-gate.mjs` (`semgrep`/`axe`/generic JSON gate), `scripts/eval-score.mjs` (offline recall + `inputs_sha256` stale-hash scorer).
- **Ecosystem interop:** `.gitattributes` (`* text=auto eol=lf`), `@kairasystems/kaira-kit` `package.json` metadata (`bin.floor-guard`, `files`, `export:skills`), `kaira-doc` / `kaira-audit` dispatch in `kaira-router` and `kit_target` routing in `retro-evolve`, and Archiving ADRs (`docs/adr/superseded/`).

### Changed
- `scripts/floor-guard.mjs`: Unified SARIF 2.1.0 (`--format sarif`, `KAIRA-KIT-*`, `automationDetails.id: "kaira-kit/"`, `kaira/v1` `partialFingerprints`), `--format text|json|sarif`, `--json` (`schemaVersion: 1` + `errorKind` + `next[]` + TDZ-safe `bail()`), `--out <path>` (symlink-safe containment), `--exclude-rules <csv>`, `--capabilities` (`kaira-spoke/v1`), and `.kaira/ignore` fallback support.
- `scripts/second-opinion.mjs`: Hardened empty-reply failure, atomic `--out`, `ETIMEDOUT` (`124`) / signal failure reporting (no `status null`), provider-scoped env allowlist, SHA-256 anti-breakout fence delimiters, requested-vs-reported model check (`exit 3`), `10 MiB` `-o` read cap, junction-safe `isDirectRun`, and `--json` (`schemaVersion: 1`).
- `scripts/command-guard.mjs`: Replaced ad-hoc git flag loops with value-aware `parseGitSubArgs`; added `local-git-wipe` (`reset --hard`/`--har`, `clean -f`, `checkout .`, `restore .`, `branch -D`/`-df`), `push -qd`, and `format C:\` rules.
- `scripts/memory-audit.mjs`: Added `schemaVersion: 1` `--json` (`errorKind` + `next[]`) and `attribution: "confounded"` promotion gate (`retro-evolve` updated).
- `scripts/test-guards.mjs`: Added version parity, `#anchor` slugs, strict YAML scalar, canonical artifact-path, `gitleaks --redact` contract checks, SARIF/ecosystem `floor-guard` checks, and `export-skills.mjs` drift checks.
- `references/boundary-gates.md`: Added idempotency definitive-failure (`failed`) vs unknown (`in_progress`) rule and `NOT NULL` contract-step / `down` restores shape-not-data migration notes.
- `references/review-resolution.md`: Added active-scope read-only path leak drop rule and gated `Settled` on zero unresolved non-contestable blockers.
- `references/domain-modeling-guide.md`: Added `Qualify generic nouns`, Archiving ADRs superseding, and `Rejected by author:` provenance rules.
- `skills/tdd-seams/SKILL.md`: Added repo test-policy scoping note when full suite is deferred to CI.
- `skills/constraints-guard/SKILL.md`: Documented `.constraintsignore` or `.kaira/ignore` exclusions.
- `rules/AGENTS.md`: Tightened Law 7 (`Cause (or unknown)`, full prose override for irreversible/order-sensitive steps or `"normal mode"`/`"explain"`, preserve real uncertainty hedges).
- `skills/horizon-map/SKILL.md`, `agents/kaira-spec-reviewer.md`, `agents/kaira-standards-reviewer.md`: Applied Tier 1 evidence locks (`research` blocks `grill`, fog-empty prompt, opened-URL citations, uncited high-severity -> `UNASSESSABLE`).
- `docs/SKILL_CATALOG.md`: Fixed Section 4 duplicate list numbering (`1..15`), updated script count to `10` with `export-skills.mjs`/SARIF examples, and synced live test assertion count.

## [2.2.0] - 2026-12-15

### Added
- `references/compaction-protocol.md`: Zero-Loss `/compact` Continuity protocol (when to compact, when not to compact, 6-slot retention anchor schema, `/rewind` drift recovery).
- `references/boundary-gates.md`, `references/horizon-map-template.md`, `references/domain-modeling-guide.md`: Disclosed reference files isolating narrow domain gates (FFI, schemas, recursive parsers, simulation parity, visual QA, untrusted ingestion) and templates out of core `SKILL.md` files.
- `scripts/context-nudge.mjs` + `hooks.json` (`PreInvocation`): Zero-model-token debounced context-threshold reminder (`metadata.user_markdown`) with symlink-safe scratch state and post-`/compact` auto-reset.
- `scripts/test-guards.mjs`: Added `context-nudge.mjs` unit tests and automated skill/agent/hook integrity checks (`< 3072 B` skill cap, valid frontmatter, relative-link resolution, zero stale model IDs or `<PLUGIN_ROOT>` boilerplate).

### Changed
- `scripts/second-opinion.mjs`: Upgraded `deep` preset to `gpt-6.3-astra` with hardened cross-family invocation and routing/review guards.
- `rules/AGENTS.md`: Adopted **Human-Near-the-Loop** autonomy inside explicit escalation gates plus ecological compute/subagent model discipline.
- All 13 `skills/*/SKILL.md`: Refactored into compact, agent-native control flow (~45% smaller total footprint, all `< 3 KB`) with direct relative dispatch links (`../<skill>/SKILL.md`, `../../scripts/...`, `../../references/...`) and `/compact` checkpoints on long workflows.
- `skills/kaira-router/SKILL.md`: Added ecological primary session tiering (`Light` / `Standard` / `/plan` / `Frontier Deep`), subagent `Model` tiering (`flash_lite`/`flash`/`inherit`/`pro`), and direct target-skill dispatch.
- `skills/retro-evolve/SKILL.md`: Added **Scope Gate (Anti-Sediment)** separating project-specific checks, disclosed domain gates, and global 1-in-1-out skill edits.
- `agents/kaira-comment-sicko.md`, `agents/kaira-standards-reviewer.md`, `agents/kaira-spec-reviewer.md`, `agents/kaira-inventive-catalyst.md`: Removed persona noise, resolved `Duplicated Code` conflict with `simplify-work`, and linked `boundary-gates.md`.

### Fixed
- Eliminated stale `gpt-6.2-astra` references in `doubt-interrogate` and `README.md`, removed duplicated preset tables from `cross-family-review` (`second-opinion.mjs --help` is single source of truth), and synced assertion counts in docs.

## [2.1.3] - 2026-12-11

### Added
- `simplify-work`: Added hardened, user-invoked (`disable-model-invocation: true`) post-green branch consolidation skill with strict branch-only edit boundaries, ADR/seam guards, no-op exit, fresh-context audit for >3–5 file diffs, guarded shared reuse, test-first shortcut fixes, and `floor-guard.mjs` + `git diff --stat` verification.

### Changed
- `kaira-router`, `rules/AGENTS.md`, `tdd-seams`, `docs/SKILL_CATALOG.md`, `README.md`: Wired `/simplify-work` into the pre-review workflow and updated skill counts to 13 (9 user-invoked).

## [2.1.2] - 2026-12-11

### Added
- `two-axis-review`: Required end-to-end host-engine smoke verification for FFI/`cdylib`/native bridge boundary changes (`neversame#F-003`).
- `before-building`: Added surface polarity/design token locking prompt before multi-page UI builds (`kairasystems-site#F-003`).

### Security
- `command-guard.mjs`: Closed shell/PowerShell parser bypasses including subshell/group pipeline downloaders (`$(...)`, `& { ... }`), unmatched brace trapping, backslash escape bypasses, `env -S`/`--split-string` extraction, normalized POSIX path targets (`/./`, `/../`), `iex` common parameter stripping, remote-vs-refspec `git push` detection, and Windows `\\.\PhysicalDrive*` backslash preservation after `=`.
- `floor-guard.mjs`: Hardened git invocations (`-c core.fsmonitor=false`, `--no-textconv`), fixed single-`*` glob DP matching across `/`, carved test files out of `.constraintsignore` ignores, flagged staged binary non-media diffs (`[unscanned-binary-diff]`), flagged all added rows under `## Exceptions`, added `[invalid-constraintsignore]` for symlinked/oversized ignore files, and preserved `R100` unchanged test-to-test renames.
- `second-opinion.mjs`: Resolved `--out` paths safely from `process.cwd()` with symlink-ancestor checks (`assertNoSymlinkAncestors`), sanitized `--file` header labels (`sanitizeHeaderLabel`), and simplified markdown fence generation (`makeFence`).
- `memory-audit.mjs`: Enforced root symlink containment (`rootReal`) in `maybeAddProject` and sanitized terminal output on stderr (`sanitizeTerminalText`).
- `ci.yml` / `.gitignore`: Added hardened CI workflow checks and ignored external/local audit scratch artifacts.

### Fixed
- `test-guards.mjs`: Expanded regression coverage to 157 assertions across bypass mutations, glob matching, `.constraintsignore` rules, `R100` test renames, binary diffs, and guard edge cases; removed dead Windows `codex.cmd` shim execution.

## [2.1.1] - 2026-12-11

### Added
- `constraints-guard`: Explicit quarantine sanitization verification requirement whenever skills, prompts, or evolution gates ingest external suggestions (`havumind_template#F-004`).
- `tdd-seams`: Deterministic snapshot/replay and Windows/WSL parity requirement before closing simulation gates (`neversame#F-001`).
