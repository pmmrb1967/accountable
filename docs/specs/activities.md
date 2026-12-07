# Spec: Activities and timelines

Notes, calls and emails logged on contacts and deals, their follow-ups, the stage-change entries, and the timelines that show them. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

4. **Stage-change entries in the timeline.** Users log only notes, calls and emails, but stage changes need timeline entries too. *Answer:* stage changes are stored as activities of a fourth, system-only type `stage_change`. They can't be created, edited or deleted by hand, and they have no follow-up. (Data model, Activities)
6. **Main contact changes after an activity was logged.** *Answer:* an activity keeps the contact it was linked to when logged. Changing a deal's main contact doesn't move old activities. (Activities)

## Requirements

- **R11 Activity:** type (note, call, email), contact and/or deal (at least one), description, when it happened (default now), follow-up date (optional), done (default no).
- **R25** "Log activity" on a contact or deal opens a form: type, description, when (default now), optional follow-up date.
- **R26** An activity logged on a deal is also linked to the deal's main contact, if it has one, so it shows on both timelines. An activity logged on a contact is on the contact only.
- **R27** Timeline entries show an icon for the type, the description, when it happened, and the follow-up date with a "Mark done" control if there is one. Overdue follow-ups are marked in Raspberry.
- **R28** User activities can be edited and deleted from any timeline they appear on (delete asks first).
- **R29** When a deal's stage changes, by drag, stage track or form, an entry "Moved from Proposal to Negotiation" is added to its timeline at that moment. It appears in the dashboard's recent activity. Reordering within a column adds nothing.

## Design

### Data model

**activities**: `type` text not null in (`note`, `call`, `email`, `stage_change`), `contact_id` → contacts nullable `ON DELETE CASCADE`, `deal_id` → deals nullable `ON DELETE CASCADE`, `description` text not null, `occurred_at` datetime not null, `follow_up_date` date nullable, `done` boolean not null default false, `from_stage`, `to_stage` text nullable (stage changes only). Check: `contact_id` or `deal_id` is set.

### API

| Method and path | Does |
| --- | --- |
| `POST /api/activities` | create; when `deal_id` is given and no `contact_id`, links the deal's main contact (R26); rejects `stage_change` |
| `PATCH`, `DELETE /api/activities/{id}` | edit or delete user activities; 422 for `stage_change` |

Timelines are sorted by `occurred_at` descending, then `id` descending.

### Frontend

- `Timeline`: vertical list with type icons (note, call, email, stage change), follow-up chip, Mark done, edit and delete for user entries.
