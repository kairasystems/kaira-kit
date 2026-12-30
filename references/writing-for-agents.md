# Writing for Agents (Field Manual)

## 1. Three Budgets
- **Context load:** Every word in always-on rules (`AGENTS.md`) and model-invoked skill `description`s sits in context on every turn. Keep always-on prose tiny; cut one line when adding one.
- **Cognitive load:** `disable-model-invocation: true` skills cost 0 context tokens until invoked, but the human must remember them (use a router skill like `kaira-router`).
- **Prefix cache stability:** KV cache matches strictly from token 1. Never place volatile content (dates, turn counters, to-do lists, sprint status) in `AGENTS.md`, `GEMINI.md`, or always-on rules — put changing state in separate files, situational rules in `Model Decision` rule files, and toggle MCP servers only between chats. Keep total always-on rules well under the ~20k-token cap.

## 2. Component Hierarchy (Cheapest Effective Lever First)
1. **Skill** (on-demand procedure for recognizable triggers)
2. **Script** (deterministic operations, validation, parsing)
3. **Subagent** (bounded read/review with large input and small output; right-size `Model`)
4. **Hook** (mechanical invariant inside the tool loop — prose can be skipped, hooks cannot)
5. **Always-on text** (last resort; short universal rules + compact trigger names only)

## 3. Agent-Native Writing & Anti-Sediment
- **Human-near-the-loop autonomy:** Encode hard boundaries, gates, and binary `DONE_WHEN` criteria rather than micro-steps; let agents own reversible choices.
- **Trigger descriptions:** State *what* + *when*, and explicitly note if the skill applies when code/diffs are pasted inline. Quote `description` values containing `: `; avoid `<` and `>` in frontmatter.
- **Positive framing & leading words:** Use strong pretrained anchors (*seam*, *tight red loop*, *tracer bullet*). State target actions positively; reserve prohibitions for hard safety rails paired with the positive target.
- **Progressive disclosure & zero environment caching:** Keep `SKILL.md` lean (`< 2.5 KiB` target, hard cap `3 KiB` / `3,072 B`). Use relative links (`../<skill>/SKILL.md`, `../../scripts/...`, `../../references/...`). Never cache CLI `--help` preset tables in markdown.
- **Scope gate:** Route project-specific fixes to project `CONSTRAINTS.md`/`CODING_STANDARDS.md`, narrow domain checklists to `references/boundary-gates.md`, and global `kaira-kit` skill edits only under a 1-in-1-out pruning rule *(waiver recorded for zero-bg-token slash additions `create-verify-harness` and `drift-report` filling distinct workflow gaps)*.
- **Demand vs. clarity & no-op testing:** Diagnose misses as either missing *clarity* (ambiguous contract -> tighten spec/types) or weak *demand* (agent skipped clear rule -> move to script/hook). Hide post-completion boundaries until prerequisites pass, and test skills two-way (positives + keyword-sharing near-misses) on the **weakest** target model using [eval-routing.mjs](../scripts/eval-routing.mjs).
- **Agent-first CLIs:** Offer optional `--json` (`schemaVersion: 1`, `ok`, `errorKind: "finding" | "infra"`, `next[]`) and tag suggested commands `agent: "safe" | "ask" | "ci-only"`; validate strict YAML scalars (`: ` quoted) and keep exit codes `0` (clean), `1` (finding), `2` (infra/usage) *(runner exception: `second-opinion.mjs` also uses `3` model mismatch and `124` timeout; see `--help`)*.

## 4. Subagent Anti-Creep Kickoff Charter (4 Lines)
Include in delegate prompts for implementation/review workers:
- **Scope:** *The bar in your kickoff is the whole bar — do not broaden scope, refactor neighbors, or invent follow-up work.*
- **Candor:** *No/BLOCKED is an acceptable answer; report gaps and exact command output instead of filling in guesses.*
- **Evidence:** *Return exact `HEAD` SHA / `file:line` citations and executed command outputs; cite only files actually read.*
- **Boundaries:** *Never edit ADRs, `CONSTRAINTS.md`, or files outside your assigned allowlist.*
