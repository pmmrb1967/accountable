# Spec: Contacts

The people we deal with, from leads to customers, with a filter by status and a timeline for each. The table, forms and delete dialog they share with organizations and deals are in `tables.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

5. **Deleting a contact deletes activities that also sit on a deal.** An activity logged on a deal is linked to the deal's main contact, so deleting that contact removes it from the deal's timeline too. *Answer:* delete them with the contact (R31), and say so in the confirm dialog with counts ("3 activities will be deleted, 2 of them also on deals"). Unlinking the contact and keeping those activities was considered and not chosen. Stage-change entries belong to the deal and are never linked to a contact, so they are never lost this way. (Deleting)

## Requirements

- **R9 Contact:** name (required), email, phone, job title, organization (optional), status: Lead, Qualified or Customer (default Lead).
- **R18** Columns, Contacts: Name, Status, Organization, Job title, Email, Phone. Plus a status filter: All, Lead, Qualified, Customer, with a count on each.
- **R22 Contact page:** details (editable), who added and last changed them (R80), a link to their organization, their deals as main contact, and their timeline, newest first. A "Log activity" action.
- **R31** Deleting a contact deletes their activities. Their deals are kept with no main contact.

## Design

### Data model

**contacts**: `name` text not null, `email`, `phone`, `job_title` text, `organization_id` → organizations, nullable, `ON DELETE SET NULL`, `status` text not null in (`lead`, `qualified`, `customer`), `created_by`, `updated_by` (`sign-in.md`).

### API

| Method and path | Does |
| --- | --- |
| `GET /api/contacts?status=` | list, with organization name |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts/{id}` | as for organizations (`organizations.md`); GET includes organization, deals, timeline |
| `GET /api/contacts/{id}/delete-impact` | activities to delete (and how many are also on deals), deals to unlink |
