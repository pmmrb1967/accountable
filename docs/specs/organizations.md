# Spec: Organizations

The companies we do business with, each with its contacts, deals and a combined timeline. The table, forms and delete dialog they share with contacts and deals are in `tables.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Requirements

- **R8 Organization:** name (required), website, industry, notes.
- **R18** Columns, Organizations: Name, Industry, Website, Contacts (count), Open deals (count), Open value.
- **R21 Organization page:** details (editable), who added and last changed it (R80), its contacts, its deals, and a combined timeline of activities on its contacts and deals, newest first, each entry saying which contact or deal it's on.
- **R30** Deleting an organization keeps its contacts and deals, which are left with no organization.

## Design

### Data model

**organizations**: `name` text not null, `website` text, `industry` text, `notes` text, `created_by`, `updated_by` (`sign-in.md`).

### API

| Method and path | Does |
| --- | --- |
| `GET /api/organizations` | list with contact count, open deal count, open value |
| `POST /api/organizations` | create |
| `GET /api/organizations/{id}` | details + contacts + deals + timeline |
| `PATCH /api/organizations/{id}` | update |
| `DELETE /api/organizations/{id}` | delete (R30) |
| `GET /api/organizations/{id}/delete-impact` | counts for the confirm dialog |
