# Spec: Search

The search box in the top bar, which finds any organization, contact or deal by part of its name. Each table's own search box (R13) is in `tables.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

20. **Ignoring case the same way on SQLite and Postgres.** SQLite's `lower()` and `LIKE` ignore case for English letters only, while Postgres ignores it for every letter, so "émile" would find "Émile" on one and not the other. *Answer:* both compare `lower(name)` with the lowered search text. On SQLite, each connection replaces `lower()` with Python's `str.lower`, through the same engine event that switches on foreign keys, so every letter matches the same way on both. `%`, `_` and `\` in the search text are matched as themselves. (Design)

## Requirements

- **R71** A search box in the top bar, on every page, with the placeholder "Search". As you type, a dropdown under it shows what matches, grouped as Organizations, Contacts and Deals, up to 5 of each. Groups with nothing are left out. Pressing `/` anywhere outside a field puts the cursor in the box.
- **R72** A record matches when its name contains the text typed, ignoring case and the spaces around it (concern 20). Names that start with it come first, then the rest, each in name order.
- **R73** Each result shows its name and one detail: an organization its industry, a contact their organization, a deal its organization and stage tag. Up and Down move through the results, Enter or a click opens the record's page, and Escape closes the dropdown. Opening a record clears the box.
- **R74** When nothing matches, the dropdown says so plainly ("Nothing matches "acme"").

## Design

### API

| Method and path | Does |
| --- | --- |
| `GET /api/search?q=` | `{ organizations, contacts, deals }`, up to 5 each, matched and ordered as in R72; each item has `id`, `name` and its detail; an empty `q` returns three empty lists |

### Frontend

- `SearchBox`: a `cmdk` command list in a Radix Popover, sitting in the top bar after the section tabs, before the user menu. The box is a pill in the panel color with a Lucide search icon, 280px wide, shrinking to as little as 160px when the top bar is short of room (a narrow window, or a scrollbar beside a 1280px one). The dropdown is a panel (14px radius, no outline) with small group headings in secondary ink and Lucide icons for each type (building, person, handshake). The highlighted result takes a tint of the ink. It asks the API 150 ms after the last key. Once open, the dropdown stays open while the next results load, but it lists only results for the text in the box: until they arrive it says "Searching…" and has nothing to pick, so Enter never opens a result of an earlier search.
