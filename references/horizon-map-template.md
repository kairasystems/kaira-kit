# Horizon Map Template

Keep the map ultra-lean — an index, never a dump. Full reasoning lives only inside each resolved ticket.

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
