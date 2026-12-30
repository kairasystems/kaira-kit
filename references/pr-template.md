# PR Body Template (Evidence & Blast Radius)

Use for concise, high-signal pull request descriptions. Omit sections that genuinely do not apply.

```markdown
## Summary
<1–2 lines: what changed and why, using the smallest visual (mermaid/diff table/screenshot) when behavior or topology changed.>

## Door & Blast Radius
- **Door:** `Two-Way` (easy revert) | `One-Way` (schema/migration/public API/auth/billing — rollback plan below)
- **One safety fact:** <the single fact this change relies on + proof rung from `doubt-interrogate` Mode 5>
- **Rollback:** <exact command or revert note for One-Way changes>

## Evidence (Before / After)
- **Commands executed *after last edit*:**
  - `<command>` -> `<exit code + key summary line>`
- **Before -> After:** <observed behavior, screenshot pair, or red->green repro log>
- **Unverified / gaps:** <explicitly list anything not executed or `"none"`>

## Things I Didn't Touch (Intentionally)
- <nearby smell, unrelated file, or follow-up left untouched on purpose to keep blast radius minimal>
```
