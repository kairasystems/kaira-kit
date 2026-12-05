---
name: horizon-map
description: >-
  Navigate a large, foggy multi-session initiative from raw concept to executable vertical TDD slices:
  reframe ambiguous problem shapes with verified domain terms, chart a living decision frontier
  (GitHub Issues or local docs/maps/), stress-test dual structural shapes, and hand off clean
  vertical slices to tdd-seams.
disable-model-invocation: true
---

# Horizon Map

Use when a body of work is **too large or too foggy for a single session** (a new subsystem, major migration, or ambiguous architecture). If the path fits in one session, stop immediately and route to `grill-domain` or `tdd-seams` instead.

## Operating Rules

- **Decisions before code:** Charting and working the frontier resolve *decisions*, not build tasks, until the fog clears into vertical slices.
- **One decision per session:** Resolve at most **1 decision ticket per session** (parallel AFK `research` subagents are the only exception) so the context window stays sharp.
- **Name, never bare IDs:** Always refer to maps and decisions by their readable title (wrapping any issue link inside the title), never walls of `#42, #43`.
- **Zero-setup storage:** Use **GitHub Issues** (`gh issue`, label `horizon:map` + child/linked tickets) when the repo tracks work on GitHub, or fall back seamlessly to local Markdown (`docs/maps/<slug>.md` + `docs/maps/<slug>/<decision>.md`).

---

## Stage 1: Reframe Gate (Clear Terminology Before Charting)

Before creating any map or ticket:
1. **Disambiguate problem shapes:** If the user's description could name 2–3 distinct engineering problems, list them with the exact term that names each and the single distinguishing sign. Confirm which one we are solving.
2. **Surface verified domain language:** Identify the 5–8 highest-leverage domain or neighboring-field terms (what carries over and where analogies break) that would change what gets built. Verify any cited reference before naming it; drop unverified citations.
3. **Lock Destination & Scope:** Rewrite the goal into a 1–2 line **Destination** and record explicit **Out of scope** boundaries.

---

## Stage 2: Chart & Work the Decision Frontier

Keep the map ultra-lean — an **index**, never a dump. Full reasoning lives only inside each resolved ticket.

```markdown
# Horizon Map: <Readable Title>

## Destination
<1-2 lines stating what "fog cleared" looks like>

## Notes
<Domain constraints, standing preferences, relevant GLOSSARY.md / ADR links>

## Decided
- [<Closed Decision Title>](link): <1-line gist of the locked decision>

## Frontier (Open Decision Tickets)
<!-- Required for local docs/maps/ trackers; omit on GitHub Issues where open child issues are queried natively -->
- [<Open Decision Title>](link) — `<type>` (`HITL`|`AFK`, ready | blocked by `<Title>`)

## Fog (Not Yet Specifiable)
- <In-scope uncertainty that is still too coarse to phrase as a sharp question>

## Out of Scope
- <Explicitly excluded work and why — never graduates into tickets>
```

### Decision Ticket Types
- **`research` (AFK):** Fact-finding (docs, APIs, codebase surveys) delegated to fresh read-only subagents in parallel.
- **`grill` (HITL):** Live decision interview via `grill-domain` (updates `GLOSSARY.md` / verbatim ADRs inline).
- **`prototype` (HITL):** 2–3 contrasting throwaway prototypes on a throwaway branch when UI feel or state dynamics cannot be settled on paper.
- **`unblock` (HITL or AFK):** Concrete prerequisite work (access, sample dataset, benchmark run) needed before a decision can be made.

### Session Flow
- **Charting session:** Run Stage 1 → breadth-first scan of open unknowns → if zero fog exists, stop and hand off to `grill-domain`/`tdd-seams`. Otherwise create the map, create only the **sharp** tickets (`Fog` stays un-ticketed until the frontier reaches it), fire parallel AFK `research` tickets, and stop.
- **Working session:** Load the lean map → pick the first unblocked frontier ticket (or user's chosen ticket) → resolve it per its type → record the 1-line gist under `## Decided` → graduate any newly sharpened `Fog` items or move out-of-scope discoveries to `## Out of Scope` → stop.

---

## Stage 3: Dual-Shape Architecture Check (Irreversible Decisions)

Before locking any hard-to-reverse structural decision on the frontier:
1. Sketch **2 genuinely contrasting shapes** (types, interfaces, module boundaries, state ownership).
2. Pick the shape where **each piece of state has one clear owner**, **each task has one canonical path**, and **callers need to know the least**.
3. For high-stakes or contested shapes, run an independent read-only check via `cross-family-review` (`second-opinion.mjs --preset deep --effort medium`) or `priima-inventive-catalyst` before committing the decision.

---

## Stage 4: Vertical Slice Handoff (When Fog Clears)

Once `## Fog` is empty and no open decision tickets remain:
1. Map the dependency graph bottom-up, placing **highest-risk / assumption-breaking work earliest** (fail fast).
2. Break execution into **vertical, 1-session slices** (never horizontal layers like "all DB, then all API, then all UI"). Each slice specifies:
   - Goal & files likely touched
   - Explicit testable acceptance criteria
   - Exact verification command(s) + `floor-guard.mjs`
   - Integration checkpoint every 2–3 slices
3. Hand off slice #1 cleanly to `tdd-seams`.

---

## Session Exit: Copy-Paste `Next Session Prompt`

At the end of **every** session (after charting, after closing 1 decision ticket, or after Stage 4 slice handoff), ALWAYS finish with a fenced `text` block titled **`Next Session Prompt`** containing a single self-contained prompt the user can copy straight into a fresh session:
- **While frontier tickets remain:**
  ```text
  /horizon-map Work the next frontier ticket on <map-path-or-issue-url>: "<Next Ticket Title>" (<ticket-path-or-url>).
  ```
- **When Fog & Frontier are empty (Stage 4 handoff):**
  ```text
  Implement Slice 1 ("<Slice 1 Title>") from <map-path-or-issue-url> using tdd-seams and verify with floor-guard.mjs.
  ```
