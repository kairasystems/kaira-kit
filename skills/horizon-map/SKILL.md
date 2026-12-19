---
name: horizon-map
description: "Navigate a large, foggy multi-session initiative from raw concept to vertical TDD slices via domain reframing, a living decision frontier, and dual-shape checks."
disable-model-invocation: true
---

# Horizon Map

**SCOPE GATE:** If solvable in one session, stop and route to [grill-domain](../grill-domain/SKILL.md) or [tdd-seams](../tdd-seams/SKILL.md).

## Operating Rules
- **Decisions before code:** Resolve frontier decisions until fog clears into vertical slices.
- **Cycle discipline:** Focus on 1 decision ticket per cycle (batch only tightly coupled trivial items); run parallel AFK `research`/`unblock` subagents (`Model="flash"`). At cycle end, emit a pre-filled `/compact` block ([compaction-protocol.md](../../references/compaction-protocol.md)) OR a `Next Session Prompt`.
- **Readable titles & storage:** Name items by title (never bare `#ID` lists). Use GitHub Issues (`gh issue`, label `horizon:map`) or `docs/maps/<slug>.md` + `docs/maps/<slug>/<decision>.md`.

## 4 Stages
1. **Reframe Gate:** Disambiguate 2–3 competing shapes; surface 5–8 domain terms (cite only URLs/anchors opened this session; drop unverified); lock 1–2 line **Destination** + **Out of Scope**.
2. **Chart & Work Frontier:** Load [horizon-map-template.md](../../references/horizon-map-template.md) for new maps. Ticket types: `research` (AFK `flash`; **always blocks a `grill` decision ticket**), `grill` (HITL [grill-domain](../grill-domain/SKILL.md)), `prototype` (HITL), `unblock`. Keep `Fog` un-ticketed until sharpened.
   - *Charting:* Reframe -> scan unknowns -> zero fog? hand off; else create map + tickets, launch AFK `research`, emit exit.
   - *Working:* Resolve first unblocked ticket -> add gist to `## Decided` -> sharpen `Fog` or move to `## Out of Scope` -> if no unblocked tickets remain while `## Fog` is non-empty, ask the user how to ticket it -> emit exit.
3. **Dual-Shape Check (Irreversible Architecture):** Contrast 2 shapes pulling different levers (single state owner, canonical path, least caller knowledge). Stress-test contested shapes via [second-opinion.mjs](../../scripts/second-opinion.mjs) (`--preset deep --effort medium`) or `kaira-inventive-catalyst` (`Model="pro"`).
4. **Vertical Slice Handoff:** When `## Fog` and open tickets are empty, order bottom-up (highest-risk first) into 1-session slices (goal/files, acceptance criteria, checks + [floor-guard.mjs](../../scripts/floor-guard.mjs), integration check every 2–3 slices). Hand off Slice 1 to [tdd-seams](../tdd-seams/SKILL.md).

## Cycle Exit
Emit either a pre-filled `/compact` block or a `text` block titled **`Next Session Prompt`**:
```text
/horizon-map Work next frontier ticket on <map-path-or-url>: "<Title>" (<ticket-path-or-url>).
```
(Stage 4: `Implement Slice 1 ("<Title>") from <map-path-or-url> using tdd-seams and verify with floor-guard.mjs.`)
