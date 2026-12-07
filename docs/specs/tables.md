# Spec: Tables, forms and deleting

What the Organizations, Contacts and Deals sections share: the tables, the add and edit forms, and deleting from a table or a record page. Each record's own fields, columns, page and delete effects are in `organizations.md`, `contacts.md` and `deals.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Requirements

### Tables (Organizations, Contacts, Deals)

- **R13** Each table has a search box that filters as you type, case-insensitive, across the visible text columns.
- **R14** Clicking a column heading sorts by it; clicking again reverses; a third click clears the sort. An arrow shows the current sort.
- **R15** An Add button opens a form in a side panel. Required fields are marked and checked before saving, with a short message next to the field.
- **R16** Each row has Edit (same side panel, filled in) and Delete. Clicking the row's name opens the record's page.
- **R17** Delete asks first in a dialog that names the record and says what happens to linked records, with counts (see R30–R32).
- **R18** Columns: each table's columns are in its area's file (`organizations.md`, `contacts.md`, `deals.md`).
- **R20** An empty search result says so plainly ("No deals match "acme"").

### Record pages

- **R24** Deleting from a record page asks as in R17 and returns to the table.
- **R80** Each organization, contact and deal page shows, under its details, who added it and when, and who last changed it and when: "Added by Sam Rivera on 3 Dec 2026 · Last changed by Alex Chen on 5 Dec 2026" (R69). Records with no author say "Sample data" (concern 25). The last-changed part is left out when the record hasn't changed since it was added.

## Design

### Shared components

- `DataTable`: TanStack Table with search box, sortable headings, row actions menu (Edit, Delete), empty state, used by all three tables.
- `SidePanel`: Radix Dialog sliding from the right, holding the add and edit forms.
- `ConfirmDialog`: names the record and lists the effects from `delete-impact`; the confirm button is Raspberry and says "Delete".
- Selects for organization and contact are searchable comboboxes.
