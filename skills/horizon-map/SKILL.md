---
name: horizon-map
description: "Navigate a large, foggy multi-session initiative from raw concept to vertical TDD slices via domain reframing, a living decision frontier, and dual-shape checks."
disable-model-invocation: true
---

# Horizon Map

**SCOPE GATE:** If solvable in one session, stop and route to [grill-domain](../grill-domain/SKILL.md) or [tdd-seams](../tdd-seams/SKILL.md).

## Operating Rules
- **Decisions before code:** Resolve frontier decisions until fog clears into vertical slices.
- **Cycle discipline:** Resolve 1 decision ticket per cycle; run parallel AFK `research`/`unblock` subagents (`Model="flash"`). At cycle end, emit either a pre-filled `/compact` block ([compaction-protocol.md](../../references/compaction-protocol.md)) to continue in-session OR a `Next Session Prompt` for a new chat.
- **Readable titles & storage:** Name items by title (never bare `#ID` lists). Use GitHub Issues (`gh issue`, label `horizon:map`) or `docs/maps/<slug>.md` + `docs/maps/<slug>/<decision>.md`.

## 4 Stages
1. **Reframe Gate:** Disambiguate 2–3 competing problem shapes; surface 5–8 verified domain terms (drop unverified citations); lock 1–2 line **Destination** + **Out of Scope**.
2. **Chart & Work Frontier:** Load [horizon-map-template.md](../../references/horizon-map-template.md) for new maps. Ticket types: `research` (AFK `flash` subagents), `grill` (HITL via [grill-domain](../grill-domain/SKILL.md)), `prototype` (HITL), `unblock` (HITL/AFK). Keep `Fog` un-ticketed until sharpened.
   - *Charting:* Stage 1 -> scan unknowns -> if zero fog, hand off to `grill-domain`/`tdd-seams`; else create map + sharp tickets, launch AFK `research`, emit cycle exit.
   - *Working:* Load map -> resolve first unblocked ticket -> add 1-line gist to `## Decided` -> graduate sharpened `Fog` or move exclusions to `## Out of Scope` -> emit cycle exit.
3. **Dual-Shape Check (Irreversible Architecture):** Sketch 2 contrasting shapes; pick single state owner + canonical path + least caller knowledge. Stress-test contested shapes via [second-opinion.mjs](../../scripts/second-opinion.mjs) (`--preset deep --effort medium`) or `invoke_subagent(TypeName="kaira-inventive-catalyst", Model="pro")`.
4. **Vertical Slice Handoff:** When `## Fog` and open tickets are empty, order bottom-up (highest-risk first) into vertical 1-session slices (goal/files, acceptance criteria, checks + [floor-guard.mjs](../../scripts/floor-guard.mjs), integration checkpoint every 2–3 slices). Hand off Slice 1 to [tdd-seams](../tdd-seams/SKILL.md).

## Cycle Exit
Emit either a pre-filled `/compact` block or a `text` block titled **`Next Session Prompt`**:
```text
/horizon-map Work next frontier ticket on <map-path-or-url>: "<Title>" (<ticket-path-or-url>).
```
(Stage 4: `Implement Slice 1 ("<Title>") from <map-path-or-url> using tdd-seams and verify with floor-guard.mjs.`)
