# Writing for Agents (Field Manual)

## 1. Three Budgets
- **Context load:** Every word in always-on rules (`AGENTS.md`) and model-invoked skill `description`s sits in context on every turn. Keep always-on prose tiny; cut one line when adding one.
- **Cognitive load:** `disable-model-invocation: true` skills cost 0 context tokens until invoked, but the human must remember them (use a router skill like `priima-router`).
- **Prefix cache stability:** KV cache matches strictly from token 1. Never place volatile content (dates, turn counters, to-do lists, sprint status) in `AGENTS.md`, `GEMINI.md`, or always-on rules — put changing state in separate files, situational rules in `Model Decision` rule files, and toggle MCP servers only between chats. Keep total always-on rules well under the ~20k-token cap.

## 2. Component Hierarchy (Cheapest Effective Lever First)
1. **Skill** (on-demand procedure for recognizable triggers)
2. **Script** (deterministic operations, validation, parsing)
3. **Subagent** (bounded read/review with large input and small output)
4. **Hook** (mechanical invariant inside the tool loop — prose can be skipped, hooks cannot)
5. **Always-on text** (last resort; short universal rules + trigger names only)

## 3. Writing Sharp Triggers & Bodies
- **Trigger descriptions:** State *what* + *when*, and explicitly note if the skill applies when code/diffs are pasted inline (models otherwise skip skills and answer directly).
- **YAML safety:** Quote `description` values containing `: ` so strict parsers do not fail. Keep `name` lowercase kebab-case matching the directory. Avoid `<` and `>` in frontmatter.
- **Leading words & positive framing:** Use strong pretrained anchors (*seam*, *tight red loop*, *tracer bullet*). State what TO do rather than what NOT to do.
- **Progressive disclosure & no-ops:** Keep `SKILL.md` lean (< 8 KB), push templates/docs into `references/`, and delete sentences the model already obeys by default. Test new skills on a weaker/faster model to expose ambiguity.
