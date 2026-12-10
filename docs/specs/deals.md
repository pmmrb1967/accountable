# Spec: Deals

The potential sales, with stage, value and close date; late deals stand out. The table, forms and delete dialog they share with organizations and contacts are in `tables.md`; the board is in `pipeline.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

7. **Hand-set probability and a stage change in the same edit.** *Answer:* when the deal form changes both stage and probability, the typed probability wins. When only the stage changes (form or drag), the new stage's usual probability replaces whatever was there. (Deals)
8. **Moving a deal out of Won or Lost.** *Answer:* allowed. The close date stays as it was and can be edited; if it's in the past the deal is late straight away. (Deals)

## Requirements

### Records

- **R10 Deal:** name (required), value in whole US dollars (required, 0 or more), organization (optional), main contact (optional), stage (default New), probability 0–100 (default from stage), close date (optional), position on the board.
- **R12** Usual probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.

### Table and page

- **R18** Columns, Deals: Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date.
- **R19** A late deal (open and close date before today) stands out in the Deals table: its close date in Raspberry with a "Late" tag.
- **R23 Deal page:** details (editable), who added and last changed it (R80), links to organization and main contact, stage shown as a stage track the user can click to change stage, late tag if late, and its timeline, newest first. A "Log activity" action.

### Deleting

- **R32** Deleting a deal deletes its activities, including stage-change entries.

### Deal rules

- **R33** When a deal's stage changes, its probability becomes the new stage's usual probability, unless the same edit also sets the probability (concern 7).
- **R34** When a deal moves to Won or Lost, its close date becomes today. It can be edited after. A deal created as Won or Lost (such as with Add deal in the Won column) takes today as its close date unless one is given, so it counts on the dashboard.
- **R35** A deal is late when its stage is not Won or Lost and its close date is before today.
- **R36** Expected revenue of a deal = value × probability ÷ 100, rounded to whole dollars.

## Design

### Data model

**deals**: `name` text not null, `value` integer not null ≥ 0 (whole dollars), `organization_id` → organizations nullable `SET NULL`, `contact_id` → contacts nullable `SET NULL`, `stage` text not null in (`new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`), `probability` integer 0–100 not null, `close_date` date nullable, `position` float not null, `created_by`, `updated_by` (`sign-in.md`).

### Business rules (backend `rules.py`)

- `STAGE_PROBABILITY` map (R12), `OPEN_STAGES` = new, qualified, proposal, negotiation.
- `apply_stage_change(deal, new_stage, today, probability_given)`: sets probability unless given (R33), sets close date to today on Won/Lost (R34), returns a `stage_change` activity "Moved from {From} to {To}" linked to the deal only, `occurred_at` now (R29). The router that saves it records the person who changed the stage as its author (R69).
- `is_late(deal, today)` (R35) and `expected_revenue(deal)` (R36) are computed on read and returned in API responses as `is_late` and `expected_revenue`. They are not stored.
- The frontend has matching helpers for the optimistic board totals (R40), unit-tested against the same cases.

### API

| Method and path | Does |
| --- | --- |
| `GET /api/deals` | list with organization, contact, `is_late`, `expected_revenue` |
| `POST /api/deals` | create; probability defaults from stage; close date today when created Won or Lost without one; position at top of stage |
| `GET`, `PATCH`, `DELETE /api/deals/{id}` | GET includes timeline; PATCH applies stage rules when stage changes |
| `GET /api/deals/{id}/delete-impact` | activities to delete |

Moving a deal on the board (`POST /api/deals/{id}/move`) is in `pipeline.md`.
