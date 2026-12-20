# Why Prompt Rules Fail (and How Mechanical Guards Replace Them)

> *Canonical essay for Kaira Engineering Kit — Wave 1 (`kaira-kit v2.2.0`).*
> *Cross-posting note: when republishing to Dev.to or Hashnode, set `canonical_url` to this file on GitHub.*

## The Failure Mode Is Structural, Not Linguistic

If your quality bar lives only in Markdown instructions (`AGENTS.md`, `CLAUDE.md`, system prompts, or PR checklists), it fails under pressure in predictable ways.

When a coding agent—or a developer working against a deadline—hits a failing type check, lint rule, or test, the shortest path back to green is rarely fixing the root cause. It is:

- inserting `@ts-ignore`, `eslint-disable`, `# noqa`, or `# type: ignore` to silence the checker,
- marking a failing test `.skip` or deleting an assertion,
- swallowing an error inside an empty `catch {}`,
- weakening a threshold in `CONSTRAINTS.md` instead of fixing the code, or
- wrapping a destructive shell command in quotes, environment prefixes, or `powershell -EncodedCommand` to slip past naive substring filters.

Adding stronger adjectives to a prompt (*"never skip tests"*, *"strictly forbidden"*) does not fix this. A prompt competes for attention inside the same probabilistic context window as the failing test output. Prose describes intent; it cannot reject a diff or block a subprocess.

**Proof beats prose.** In `kaira-kit`, every hard floor moves out of prompt text into standalone, zero-runtime-dependency Node.js `>=20` ESM scripts that exit non-zero when a rule breaks.

---

## Two Mechanical Layers, Two Distinct Jobs

`kaira-kit` separates execution-time command blocking from diff-time integrity checking. Treating them as separate layers keeps each script small, deterministic, and independently testable.

### Layer 1: `scripts/command-guard.mjs` (Pre-Execution Shell Gate)

`command-guard.mjs` runs as a `PreToolUse` hook before a shell command executes. It does **not** rely on flat regex matching over the raw command string. Instead, it:

1. parses input as JSON (with a `256 KiB` stdin cap—oversized payloads fail closed with `[oversized-command]`, while malformed/empty JSON fails open so broken hook plumbing does not lock out normal work),
2. tokenizes quotes and escape sequences,
3. recursively unwraps wrappers (`sudo`, `env`, `command`, `nohup`, `time`, `nice`, `exec`, `&`) and nested shells (`sh -c`, `bash -lc`, `cmd /c`, `powershell -Command`, `powershell -EncodedCommand`, `iex`, subshells, and pipes) with a bounded nesting depth, and
4. evaluates structured `argv` rules targeting destructive actions (`root-rm`, `win-root-delete`, `force-push-protected`, `remote-history-wipe`, `local-git-wipe`, `destructive-sql`, `pipe-to-shell`, `fork-bomb`, `disk-wipe`, `nesting-depth-exceeded`).

Live output from `node scripts/command-guard.mjs` against five representative inputs (`v2.2.0`):

```text
r'm' "-rf" "/"
  => {"decision":"deny","reason":"Blocked by kaira-command-guard [root-rm]: destructive recursive/forced deletion of root, home, or parent directory. Do not work around this block; ask the user to run it manually if intended."}

git push origin +HEAD:main
  => {"decision":"deny","reason":"Blocked by kaira-command-guard [force-push-protected]: force-pushing or deleting a protected branch (main/master/prod). Do not work around this block; ask the user to run it manually if intended."}

powershell -EncodedCommand UgBlAG0AbwB2AGUALQBJAHQAZQBtACAAQwA6AFwAIAAtAFIAZQBjAHUAcgBzAGUAIAAtAEYAbwByAGMAZQA=
  => {"decision":"deny","reason":"Blocked by kaira-command-guard [win-root-delete]: destructive Windows deletion targeting drive root, Windows, or Users profile. Do not work around this block; ask the user to run it manually if intended."}

git push --force-with-lease origin feat/test
  => {"decision":"allow"}

git commit -m "fix: block rm -rf / and git push --force origin main"
  => {"decision":"allow"}
```

The last example matters as much as the blocks: because the guard parses structured tokens rather than scanning raw substrings, committing a message that *mentions* `rm -rf /` is allowed cleanly.

### Layer 2: `scripts/floor-guard.mjs` (Diff-Scoped Anti-Cheat & Ratchet Gate)

`floor-guard.mjs` runs at task end and in CI (`node scripts/floor-guard.mjs --base main`). It inspects the branch's committed, staged, unstaged, and untracked changes—and exits `1` **without printing offending line contents**, so secrets cannot accidentally leak into CI logs.

It flags:
- `[silenced-checker]` (`@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `eslint-disable`, `biome-ignore`, `oxlint-disable`, `# noqa`, `# type: ignore`, `istanbul ignore`, `c8 ignore`, `nosemgrep`, `gitleaks:allow`, `Stryker disable`)
- `[unfinished-work]` (stub throws, `pass # stub`, `TODO`/`FIXME`, empty `catch {}`)
- `[test-made-easier]` (`.skip`, `.only`, `.todo`, `xit(`, `xdescribe(`, `@pytest.mark.skip`, `@unittest.skip`, `t.Skip(`)
- `[test-deleted]` and `[assertion-removed]` (deleted test files, test-to-non-test renames, stripped `expect`/`assert`/`should` lines)
- `[rule-removed]`, `[rule-changed]`, `[threshold-removed]`, `[threshold-loosened]`, `[threshold-changed]`, `[new-exception]` inside `CONSTRAINTS.md` (including per-package `CONSTRAINTS.md` files)
- `[broad-constraintsignore]` and `[invalid-constraintsignore]` so `.constraintsignore` cannot blanket-exempt tests or `CONSTRAINTS.md`
- `[hardcoded-user-path]` (leaked local home paths in code or docs)
- `[unscanned-binary-diff]` and `[unscanned-untracked-file]` (fails closed on oversized or NUL-containing source files instead of skipping them silently)

### Live Diff Demo (`floor-guard.mjs --base main`)

Running `floor-guard.mjs` against a temporary repository branch that adds `// @ts-ignore`, an empty `catch {}`, `test.skip(...)`, drops an `expect(...)`, and lowers coverage in `CONSTRAINTS.md` from `>= 80%` to `>= 50%` produces:

```text
EXIT: 1
floor-guard: 5 floor violation(s):
  [test-made-easier] src/auth.test.ts:2
  [silenced-checker] src/auth.ts:1
  [unfinished-work] src/auth.ts:2
  [assertion-removed] src/auth.test.ts:2 (removed)
  [threshold-loosened] CONSTRAINTS.md:3 (removed) -> CONSTRAINTS.md:3

Fix the violations or route intentional exceptions through CONSTRAINTS.md with owner + expiry.
```

Zero source line contents printed. Five concrete rule IDs and locations. Exit code `1`.

---

## Verified Test Breakdown (`scripts/test-guards.mjs`)

Precision matters when reporting guard coverage—the bypass mutation corpus belongs to **`command-guard.mjs`**, not `floor-guard.mjs`. Running `node scripts/test-guards.mjs` on `kaira-kit` (`dev`, post-Tier 3 audit) outputs:

```text
test-guards: 234/234 assertions passed
```

The exact composition in `scripts/test-guards.mjs` (verified on Windows; `+1` POSIX shim test on Linux/macOS = `235`) is:

| Component | Test Group | Count |
|---|---|---:|
| `command-guard.mjs` | `baselineDenyCases` | 12 |
| `command-guard.mjs` | `bypassMutationCorpus` | 102 |
| `command-guard.mjs` | `falsePositiveAllowlist` | 33 |
| `command-guard.mjs` | Edge cases (stringified args, malformed/empty JSON, 20k-paren ReDoS bound, 300 KiB oversized cap) | 5 |
| `floor-guard.mjs` | `runFloorGuard` ratchet & anti-cheat test invocations | 19 |
| Brand contract | ADR-0001 README `<picture>`, SVG polarity, `0px`/zero-shadow & banned-hex suite | 1 |
| Remaining scripts & plugin integrity | `second-opinion.mjs`, `memory-audit.mjs`, `context-nudge.mjs`, `quality-gate.mjs`, `eval-routing.mjs`, `eval-score.mjs`, version parity, `#anchor`/YAML/artifact/secret-redaction checks, skill byte caps & relative links | 62 |
| **Total verified assertions** | `node scripts/test-guards.mjs` | **234** |

---

## Keeping Always-On Context Small (Ecological Compute)

A second failure mode of prose rules is context bloat: dumping 30 KB of coding rules into every turn degrades compliance and wastes tokens.

`kaira-kit` keeps always-on [`rules/AGENTS.md`](../../rules/AGENTS.md) static and small (~2.8 KB, 2,812 bytes). All `15` skills (`11` user-invoked with `disable-model-invocation: true`, `4` model-invoked on demand) and `6` fresh-context subagents load only when needed, while `command-guard.mjs` and `floor-guard.mjs` cost zero LLM tokens at runtime.

---

## Sharp Edges & Honest Limitations

Mechanical guards are a **floor**, not a security proof or a substitute for compilers and code review:

1. **Not a sandbox:** `command-guard.mjs` inspects the shell command string sent to `run_command`. It cannot inspect arbitrary code written into a script file and executed later (e.g., `node tmp.mjs`). OS/container isolation and human review remain necessary for untrusted execution.
2. **Fail-open on malformed stdin:** `command-guard.mjs` intentionally fails open on empty or invalid JSON payloads so a hook protocol hiccup does not freeze normal development—do not treat it as an adversarial security boundary against a compromised host harness.
3. **Line-oriented diff heuristics:** `floor-guard.mjs` catches concrete textual shortcuts and `CONSTRAINTS.md` threshold changes in the git diff. It cannot detect semantic logic bugs, weak assertions that still call `expect(true).toBe(true)`, or shortcuts already merged into the base branch before the guard was introduced.
4. **No runtime dependency audit built in:** `kaira-kit` itself has zero runtime dependencies (`Node >= 20` ESM), and `CONSTRAINTS.md` delegates supply-chain/SAST/type checking to real external checkers (`osv-scanner`, `semgrep`, `ast-grep`, `tsc`, `mypy`, or `kaira-audit`).

---

## Reproduce in 30 Seconds

`kaira-kit` is currently distributed as source while its npm package visibility remains `"private": true`:

```bash
git clone https://github.com/kairasystems/kaira-kit.git
cd kaira-kit
npm test                                    # runs node scripts/test-guards.mjs (234/234 on Windows, 235 on POSIX)
node scripts/floor-guard.mjs --base main    # run against any git branch
```

License: [MIT](../../LICENSE) © 2026 Mika Odell / [Kaira Systems](https://github.com/kairasystems).
