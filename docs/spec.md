# Spec: Accountable

This spec describes Accountable as it is today: the problem it solves, what it does, and how it is built. It is the reference for the product. Every change updates it in the same branch, so it always matches the code. Each change's own reasons and plan are in `docs/changes/<branch name>/`. Tech choices follow `docs/TECH_STACK.md`; the look follows the brand skill.

Requirement numbers (R1, R2…) and concern numbers are cited by code, tests and plans. Keep them stable: give new requirements new numbers, and mark removed ones as removed rather than renumbering.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, with revenue and deals won month by month, the open pipeline and its expected revenue, a sales funnel, recent activity and the follow-ups coming up or overdue. It should be visually stunning.
- **Organizations**: the companies we do business with, each with its contacts, deals and a combined timeline.
- **Contacts**: the people we deal with, from leads to customers, with a filter by status and a timeline for each.
- **Deals**: the potential sales, with stage, value and close date; late deals stand out.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by drag and drop.

It works on four kinds of record (organizations, contacts, deals and activities) and comes with realistic sample data, so every screen looks alive the first time it starts.

## Who uses it

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Later

Not built yet, and each needs its own change: sign-in, several people sharing the same data, and a record of who did what; making Accountable available beyond the computer it runs on (Supabase for sign-in and the database, deployed to Render, per `docs/TECH_STACK.md`). Everything listed in R7 is out of scope until a change brings it in.

## Concerns

Choices the requirements had to make, each with its answer, which the rest of the spec follows. The first 13 were agreed with the user on 2026-11-27, and 14 to 16 on 2026-12-01. To change one, update it here and in the section it points to.

1. **Fonts with no internet.** The brand fonts come from Google Fonts, but the app must work offline. *Answer:* bundle them with the `@fontsource` npm packages (Instrument Sans, Instrument Serif, JetBrains Mono) so they ship with the frontend. (Look and feel)
2. **Six stages, five brand colors.** The brand gives five colors for side-by-side series, and Raspberry is the alert color, which late deals and overdue follow-ups need. *Answer:* New Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight, Won Sea Green, Lost grey (from Midnight). Dark mode and contrast adjust some of these (concerns 15 and 16). Raspberry is kept for late and overdue only. (Look and feel)
3. **What "value reaching each stage" means in the funnel.** *Answer:* the funnel is cumulative. A deal counts in its current stage and every open stage before it, so a Negotiation deal counts in New, Qualified, Proposal and Negotiation, and a Won deal counts in all four plus Won. Lost deals are left out, because we only know where they ended up. (Dashboard)
4. **Stage-change entries in the timeline.** Users log only notes, calls and emails, but stage changes need timeline entries too. *Answer:* stage changes are stored as activities of a fourth, system-only type `stage_change`. They can't be created, edited or deleted by hand, and they have no follow-up. (Data model, Activities)
5. **Deleting a contact deletes activities that also sit on a deal.** An activity logged on a deal is linked to the deal's main contact, so deleting that contact removes it from the deal's timeline too. *Answer:* delete them with the contact (R31), and say so in the confirm dialog with counts ("3 activities will be deleted, 2 of them also on deals"). Unlinking the contact and keeping those activities was considered and not chosen. Stage-change entries belong to the deal and are never linked to a contact, so they are never lost this way. (Deleting)
6. **Main contact changes after an activity was logged.** *Answer:* an activity keeps the contact it was linked to when logged. Changing a deal's main contact doesn't move old activities. (Activities)
7. **Hand-set probability and a stage change in the same edit.** *Answer:* when the deal form changes both stage and probability, the typed probability wins. When only the stage changes (form or drag), the new stage's usual probability replaces whatever was there. (Deals)
8. **Moving a deal out of Won or Lost.** *Answer:* allowed. The close date stays as it was and can be edited; if it's in the past the deal is late straight away. (Deals)
9. **Won and Lost columns on the board.** The board has one column per stage, so six columns. *Answer:* the board's header totals cover open deals only (R40). Each column shows its own count, total value and expected revenue, so Won shows its value at 100% and Lost shows $0 USD expected. (Pipeline)
10. **Which follow-ups the dashboard shows.** *Answer:* every follow-up not done that is overdue, due today, or due in the next 14 days, in date order. Later ones show on their contact or deal timeline only. (Dashboard)
11. **"Today" and dates.** *Answer:* "today" is the computer's local date, worked out in the browser and sent to the API with requests that depend on it. Close dates and follow-up dates are plain dates; an activity's "when it happened" is a date and time. (API)
12. **Sample data ages.** *Answer:* the seed builds its dates relative to the day it runs, so a fresh seed always has deals running late, follow-ups due soon and wins spread over the last 12 months. Data seeded long ago will drift; `npm run seed` brings it back. (Sample data)
13. **Showing money with its currency.** *Answer:* `$12,500 USD` in tables, forms and cards; compact `$1.2M USD` on charts and summary tiles. Whole dollars, no cents. (Look and feel)
14. **Where the light or dark choice is kept.** R4 saves every change to the database, but the mode is a display preference, not business data. *Answer:* the browser's localStorage, read before the first paint so light mode never flashes before dark. No database or API change, and a database reset or `npm run seed` doesn't touch it. (Frontend)
15. **Midnight on dark surfaces.** Midnight is the ink in light mode and also a color in its own right: the Negotiation stage, the line chart, the current month's bar, the active tab, and the Lost grey derived from it. On the dark page it would disappear. *Answer:* in dark mode Sea Mist `#CDD8DB`, the brand's ink on dark backgrounds, takes every role Midnight has as a color, and the Lost grey is derived from Sea Mist. Text on a Sea Mist block is Midnight. (Look and feel)
16. **How readable is readable.** The spec had no numeric contrast rule. *Answer:* WCAG AA in both modes: at least 4.5:1 for normal text, 3:1 for large text (24px, or 18.66px bold), for chart marks and for the Raspberry outline on late cards, each against the surface it sits on. Controls are identified by their text, icon and place, so their edges aren't held to 3:1, as WCAG 1.4.11 allows. Light mode didn't meet it before dark mode was added, so it changed slightly to match: secondary and faint text and the chart axis labels became Midnight at 72%, the solid New blocks a darker Cerulean `#0E7A9E` (for their white text), and Raspberry behind white text (the Late tag, the Delete button, the overdue count) a darker `#D93259`; Raspberry outlines stay `#EF476F`. Chart marks that print their value as text beside them (the deals-won bars and the funnel steps) keep their brand colors and are exempt from 3:1, as WCAG 1.4.11 allows; the line and the current month's bar must reach it. A unit test checks every text pair, those marks and the late outline in both modes. (Look and feel)

## Requirements

Requirement IDs (R1, R2…) are referenced by the plan and tests.

### General

- **R1** One user, on their own computer, no sign-in.
- **R2** `npm run dev` starts the backend and frontend together and prints the URL. Opening it lands on the dashboard.
- **R3** The app needs no internet connection once installed.
- **R4** Every change is saved to the SQLite database at once and is there after a browser refresh and after a restart.
- **R5** On first start, a new database is filled with the sample data. `npm run seed` wipes the database and fills it again.
- **R6** A light mode and a dark mode, laid out for laptop and desktop screens (1280px wide and up, usable down to 1024px).
- **R7** Not built: sign-in, accounts, following the device's own light or dark setting, phone layout, AI, integrations, other currencies, extra reports, tags, custom fields, editable stages, import, export.
- **R60** A toggle in the top bar, on every page, switches between light and dark at once, with no reload. Light is the default the first time the app opens. The choice is remembered in the browser and applies after a refresh or a restart, from the first paint (concern 14).
- **R61** Every screen, panel, table, form, side panel, dialog, menu, combobox, toast, tag, chart and tooltip follows the mode. Light mode looks as it did before dark mode was added, apart from the toggle and the small contrast fixes in concern 16.
- **R62** Text and chart marks meet WCAG AA contrast in both modes (concern 16).

### Records

- **R8 Organization:** name (required), website, industry, notes.
- **R9 Contact:** name (required), email, phone, job title, organization (optional), status: Lead, Qualified or Customer (default Lead).
- **R10 Deal:** name (required), value in whole US dollars (required, 0 or more), organization (optional), main contact (optional), stage (default New), probability 0–100 (default from stage), close date (optional), position on the board.
- **R11 Activity:** type (note, call, email), contact and/or deal (at least one), description, when it happened (default now), follow-up date (optional), done (default no).
- **R12** Usual probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.

### Tables (Organizations, Contacts, Deals)

- **R13** Each table has a search box that filters as you type, case-insensitive, across the visible text columns.
- **R14** Clicking a column heading sorts by it; clicking again reverses; a third click clears the sort. An arrow shows the current sort.
- **R15** An Add button opens a form in a side panel. Required fields are marked and checked before saving, with a short message next to the field.
- **R16** Each row has Edit (same side panel, filled in) and Delete. Clicking the row's name opens the record's page.
- **R17** Delete asks first in a dialog that names the record and says what happens to linked records, with counts (see R30–R32).
- **R18** Columns:
  - Organizations: Name, Industry, Website, Contacts (count), Open deals (count), Open value.
  - Contacts: Name, Status, Organization, Job title, Email, Phone. Plus a status filter: All, Lead, Qualified, Customer, with a count on each.
  - Deals: Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date.
- **R19** A late deal (open and close date before today) stands out in the Deals table: its close date in Raspberry with a "Late" tag.
- **R20** An empty search result says so plainly ("No deals match "acme"").

### Record pages

- **R21 Organization page:** details (editable), its contacts, its deals, and a combined timeline of activities on its contacts and deals, newest first, each entry saying which contact or deal it's on.
- **R22 Contact page:** details (editable), a link to their organization, their deals as main contact, and their timeline, newest first. A "Log activity" action.
- **R23 Deal page:** details (editable), links to organization and main contact, stage shown as a stage track the user can click to change stage, late tag if late, and its timeline, newest first. A "Log activity" action.
- **R24** Deleting from a record page asks as in R17 and returns to the table.

### Activities

- **R25** "Log activity" on a contact or deal opens a form: type, description, when (default now), optional follow-up date.
- **R26** An activity logged on a deal is also linked to the deal's main contact, if it has one, so it shows on both timelines. An activity logged on a contact is on the contact only.
- **R27** Timeline entries show an icon for the type, the description, when it happened, and the follow-up date with a "Mark done" control if there is one. Overdue follow-ups are marked in Raspberry.
- **R28** User activities can be edited and deleted from any timeline they appear on (delete asks first).
- **R29** When a deal's stage changes, by drag, stage track or form, an entry "Moved from Proposal to Negotiation" is added to its timeline at that moment. It appears in the dashboard's recent activity. Reordering within a column adds nothing.

### Deleting

- **R30** Deleting an organization keeps its contacts and deals, which are left with no organization.
- **R31** Deleting a contact deletes their activities. Their deals are kept with no main contact.
- **R32** Deleting a deal deletes its activities, including stage-change entries.

### Deal rules

- **R33** When a deal's stage changes, its probability becomes the new stage's usual probability, unless the same edit also sets the probability (concern 7).
- **R34** When a deal moves to Won or Lost, its close date becomes today. It can be edited after. A deal created as Won or Lost (such as with Add deal in the Won column) takes today as its close date unless one is given, so it counts on the dashboard.
- **R35** A deal is late when its stage is not Won or Lost and its close date is before today.
- **R36** Expected revenue of a deal = value × probability ÷ 100, rounded to whole dollars.

### Pipeline

- **R37** Six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **R38** Each card shows the deal name, organization, value, probability, and close date. A late card has a Raspberry "Late" tag and close date.
- **R39** Dragging a card to another column changes its stage (R33, R34, R29 apply). Dragging within a column changes its place. A card can be dropped anywhere in a column and stays exactly there, after a refresh too.
- **R40** The board header shows the open deals' count, total value and expected revenue. Each column header shows its count, total value and expected revenue. All of them update the moment a card is dropped, before the server replies; if the save fails, the card goes back and a short message says so.
- **R41** Each column has an "Add deal" button that opens the deal form with that stage set; the new deal goes to the top of the column.
- **R42** Clicking a card opens the deal page.

### Dashboard

- **R43** Summary tiles: Open pipeline (total value of open deals, with count, and how many are running late), Expected revenue (sum over open deals), Won this month (revenue and count), and Follow-ups overdue (count, in Raspberry when above zero, with how many are due today).
- **R44** Line chart: revenue won per month for the last 12 months, including the current month, by close date of Won deals. Months with nothing show as zero.
- **R45** Bar chart: number of deals won per month over the same 12 months.
- **R46** Pipeline visual: a funnel of value reaching each stage, New to Won (concern 3), with each stage's value and count, in stage colors.
- **R47** Recent activity: the 10 most recent activities of any kind, including stage changes, each linking to its contact or deal.
- **R48** Follow-ups: open follow-ups that are overdue, due today or due within 14 days, grouped as Overdue, Today, Coming up. Each can be marked done from here, and the dashboard updates.
- **R49** Every figure is computed from the data on each load, so a deal marked Won or a new follow-up shows the next time the dashboard opens.

### Sample data

- **R50** About 12 organizations across at least 6 industries (software, manufacturing, retail, healthcare, logistics, finance, hospitality).
- **R51** About 40 contacts, mostly at organizations, a few leads with none, across all three statuses.
- **R52** About 45 deals across all six stages: 15 or more Won spread over the last 12 months with uneven totals so the charts have shape, about 6 Lost, about 20 open with close dates over the next 4 months, and 3–4 open deals running late. Values from $2,000 to $180,000 USD.
- **R53** About 90 activities over the last 12 months, including stage-change entries consistent with each deal's stage, and 8–10 open follow-ups: some overdue, some today, some in the next two weeks. Some done follow-ups too.
- **R54** Names, emails and websites are plausible and made up (domains under `.example`).

### Quality

- **R55** No errors or warnings in the browser console on any screen or action.
- **R56** `npm test` runs frontend unit tests, backend unit tests and Playwright end-to-end tests against a database of their own, and fails if any fails. Unit-test coverage is at least 80% for the frontend and the backend.
- **R58** `npm run check` runs every check and fails if any fails: Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend, ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint `complexity`, ruff `C901`), `tsc` and `ty` type checks, gitleaks over the repo and its history (the git-ignored `.env` is allowed), and `npm test`. `npm run check:quick` does the same without the end-to-end tests. `npm run format` fixes the formatting.
- **R59** Hooks keep the checks close to the work: a lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks, without the tests. In Claude Code, finishing a turn runs `npm run check:quick` and sends a failure back once (the next stop goes through, so it can't loop), and any edit to `.env` is refused.
- **R57** Before a change is called done, a person uses every section and action it touches in a real browser, the way a salesperson would, and checks each screen by eye with the console open. Passing tests is necessary but not enough.

## Design

### Architecture

```
browser ── React app (Vite, :5173) ──/api proxy──▶ FastAPI (:8000) ──▶ SQLAlchemy Core ──▶ SQLite file
```

- `frontend/`: React + TypeScript + Vite. Vite proxies `/api` to the backend, so the browser sees one origin.
- `backend/`: FastAPI app. All database access through SQLAlchemy Core expressions, no raw SQL strings.
- Database file: `data/accountable.db` at the repo root, git-ignored. The path comes from `ACCOUNTABLE_DB` when set; tests set it to a temporary file.
- On startup the backend creates the tables if missing, and seeds the sample data when it had to create them. A database whose records were all deleted is not new and stays empty.
- Ports come from `ACCOUNTABLE_API_PORT` (default 8000) and `ACCOUNTABLE_WEB_PORT` (default 5173).

### Repo layout

```
package.json            npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock backend dependencies
backend/
  accountable/
    main.py             FastAPI app, routers, startup
    serve.py            starts Uvicorn on the API port (python -m accountable.serve)
    config.py           database path and API port from the environment
    db.py               engine, metadata, tables
    rules.py            stage probabilities, late, expected revenue, stage-change logic
    queries.py          shared Core queries, request transaction, today, errors
    seed.py             sample data (python -m accountable.seed)
    routers/            organizations.py, contacts.py, deals.py, activities.py, dashboard.py
    schemas.py          Pydantic request and response models
  tests/                pytest
frontend/
  src/
    api/                typed fetch client and TanStack Query hooks
    components/         DataTable, SidePanel, ConfirmDialog, Timeline, Editors, DeleteDialogs, bits (Money, tags)...
    pages/              Dashboard, Organizations, OrganizationPage, Contacts, ContactPage, Deals, DealPage, Pipeline
    lib/                money and date formatting, stage colors, theme (read, apply and remember the mode)
    styles/global.css   the color tokens for both modes, and the styles
e2e/                    Playwright tests and config
data/                   SQLite file (git-ignored)
docs/
  spec.md               this file: the product as it is today
  TECH_STACK.md         the stack
  STATUS.md             how to run it, and a log of the work
  REVIEW.md             the review policy
  mockups/              the design directions; B is the reference
  changes/<branch>/     one folder per change: intent.md and plan.md
```

### Scripts

| Command | Does |
| --- | --- |
| `npm install` | installs the frontend and runs `uv sync` for the backend (postinstall) |
| `npm run dev` | starts backend (`uv run python -m accountable.serve`) and frontend (`vite`) together with `concurrently` |
| `npm test` | `vitest run --coverage`, then `uv run pytest --cov`, then `playwright test`; stops at the first failure; under 80% unit coverage fails |
| `npm run check` | `check:static` (the `lint:*` and `types:*` scripts and `secrets`), then `npm test`, with `npm-run-all2`, carrying on past a failure and failing at the end |
| `npm run check:quick` | the same without `test:e2e` |
| `lefthook.yml` | pre-commit: Prettier and ruff format on the staged files (re-staged), then ESLint, ruff check, `tsc`, `ty`, `gitleaks git --pre-commit --staged`; installed by `postinstall` |
| `.claude/settings.json` | Claude Code hooks: Stop runs `.claude/hooks/check-on-stop.mjs`, PreToolUse runs `.claude/hooks/protect-env.mjs` |
| `npm run format` | `prettier --write` on `frontend/`, `e2e/` and `playwright.config.ts`, then `ruff format` |
| `npm run seed` | `uv run python -m accountable.seed --reset` |

Cross-platform: scripts call `uv`, `vite` and `playwright` directly, with no shell-specific syntax. Environment variables are set with `cross-env` where needed.

### Libraries

| Need | Library |
| --- | --- |
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables (search, sort) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`: draggable cards, a droppable per column; the drop place comes from the card's position over the column) |
| Forms and validation | React Hook Form + Zod |
| Dialogs, side panels, menus | Radix UI primitives |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Dates | date-fns |
| Toasts | Sonner |
| Backend | FastAPI, SQLAlchemy Core, Pydantic, Uvicorn |
| Tests | Vitest + Testing Library, pytest + httpx TestClient, Playwright Test (`channel: "chrome"`) |
| Dev runner | concurrently, cross-env, npm-run-all2 |
| Checks | Prettier, ESLint (typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y), ruff, ty, gitleaks, `@vitest/coverage-v8`, pytest-cov |

### Data model

All tables have `id` (integer primary key), `created_at` and `updated_at`.

**organizations**: `name` text not null, `website` text, `industry` text, `notes` text.

**contacts**: `name` text not null, `email`, `phone`, `job_title` text, `organization_id` → organizations, nullable, `ON DELETE SET NULL`, `status` text not null in (`lead`, `qualified`, `customer`).

**deals**: `name` text not null, `value` integer not null ≥ 0 (whole dollars), `organization_id` → organizations nullable `SET NULL`, `contact_id` → contacts nullable `SET NULL`, `stage` text not null in (`new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`), `probability` integer 0–100 not null, `close_date` date nullable, `position` float not null.

**activities**: `type` text not null in (`note`, `call`, `email`, `stage_change`), `contact_id` → contacts nullable `ON DELETE CASCADE`, `deal_id` → deals nullable `ON DELETE CASCADE`, `description` text not null, `occurred_at` datetime not null, `follow_up_date` date nullable, `done` boolean not null default false, `from_stage`, `to_stage` text nullable (stage changes only). Check: `contact_id` or `deal_id` is set.

SQLite foreign keys are switched on per connection (`PRAGMA foreign_keys=ON` through an engine event, set with SQLAlchemy's event API). The `SET NULL` and `CASCADE` rules give R30–R32 directly. Deletes run in one transaction.

**Board position.** `position` orders cards within a stage, lower first. Dropping a card between two others sets its position to the midpoint of its neighbours; at the top, the first card's position minus 1; at the bottom, the last plus 1; in an empty column, 0. If two neighbours get closer than 1e-6, the server renumbers that column 0, 1, 2… in the same transaction. New deals go to the top.

### Business rules (backend `rules.py`)

- `STAGE_PROBABILITY` map (R12), `OPEN_STAGES` = new, qualified, proposal, negotiation.
- `apply_stage_change(deal, new_stage, today, probability_given)`: sets probability unless given (R33), sets close date to today on Won/Lost (R34), returns a `stage_change` activity "Moved from {From} to {To}" linked to the deal only, `occurred_at` now (R29).
- `is_late(deal, today)` (R35) and `expected_revenue(deal)` (R36) are computed on read and returned in API responses as `is_late` and `expected_revenue`. They are not stored.
- The frontend has matching helpers for the optimistic board totals (R40), unit-tested against the same cases.

### API

JSON over `/api`. Requests that depend on "today" take `?today=YYYY-MM-DD` from the browser; when it's missing the server's local date is used. Errors return `{ "detail": "…" }` with 404 or 422.

| Method and path | Does |
| --- | --- |
| `GET /api/organizations` | list with contact count, open deal count, open value |
| `POST /api/organizations` | create |
| `GET /api/organizations/{id}` | details + contacts + deals + timeline |
| `PATCH /api/organizations/{id}` | update |
| `DELETE /api/organizations/{id}` | delete (R30) |
| `GET /api/organizations/{id}/delete-impact` | counts for the confirm dialog |
| `GET /api/contacts?status=` | list, with organization name |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts/{id}` | as above; GET includes organization, deals, timeline |
| `GET /api/contacts/{id}/delete-impact` | activities to delete (and how many are also on deals), deals to unlink |
| `GET /api/deals` | list with organization, contact, `is_late`, `expected_revenue` |
| `POST /api/deals` | create; probability defaults from stage; close date today when created Won or Lost without one; position at top of stage |
| `GET`, `PATCH`, `DELETE /api/deals/{id}` | GET includes timeline; PATCH applies stage rules when stage changes |
| `GET /api/deals/{id}/delete-impact` | activities to delete |
| `POST /api/deals/{id}/move` | body `{ stage, before_id, after_id }`; sets stage (with rules) and position in one transaction; returns the deal |
| `POST /api/activities` | create; when `deal_id` is given and no `contact_id`, links the deal's main contact (R26); rejects `stage_change` |
| `PATCH`, `DELETE /api/activities/{id}` | edit or delete user activities; 422 for `stage_change` |
| `GET /api/dashboard?today=` | tiles, 12 monthly points (won count, won revenue), funnel, 10 recent activities, follow-ups grouped |

Timelines are sorted by `occurred_at` descending, then `id` descending.

### Frontend

**Routes:** `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Unknown routes show a plain "Page not found" with a link to the dashboard.

**Shell (mockup B):** a top bar with the Accountable wordmark on the left, the five sections as pill tabs in a rounded holder in the panel color (active tab Midnight with white text; Sea Mist with Midnight text in dark mode), the page's main action (Add…) as a Sea Green pill button at top right, and the mode toggle at the far right. The toggle is a round icon button: a moon in light mode, labelled "Dark mode", and a sun in dark mode, labelled "Light mode" (Lucide icons; the label is its accessible name and its tooltip). Pages sit on the page background in panels with 20px rounding. Page titles on the dashboard and pipeline use Instrument Serif at display size.

**Mode:** the mode is the `data-theme` attribute on `<html>`, `light` or `dark`. A small inline script in `frontend/index.html` reads localStorage key `accountable-theme` and sets the attribute before the first paint; a missing, unknown or unreadable value means light. The toggle flips the attribute and writes the key. If localStorage can't be written, the toggle still works for the visit. Nothing about the mode goes to the backend.

**Shared components:**
- `DataTable`: TanStack Table with search box, sortable headings, row actions menu (Edit, Delete), empty state, used by all three tables.
- `SidePanel`: Radix Dialog sliding from the right, holding the add and edit forms.
- `ConfirmDialog`: names the record and lists the effects from `delete-impact`; the confirm button is Raspberry and says "Delete".
- `Timeline`: vertical list with type icons (note, call, email, stage change), follow-up chip, Mark done, edit and delete for user entries.
- `Money` (in `bits.tsx` with the tags): formats `$12,500 USD` or compact `$1.2M USD` in JetBrains Mono, tabular figures.
- `StageTag`, `StatusTag`, `LateTag`: small rounded tags in the colors below.
- Selects for organization and contact are searchable comboboxes.

**Data flow:** TanStack Query holds server data. Every mutation refreshes all queries when it settles (one user and small data make that cheap), so all screens reflect a change without a manual refresh. The pipeline uses an optimistic update on drop (R40); while any move is saving it ignores server data, and a failed move puts back only that card, with a toast. Other saves that fail say so with a toast or a message in the form.

### Look and feel

The look follows Accountable's brand guidelines (the brand skill), which take priority over any general design guidance.

- **Color tokens:** every color is a token (a CSS custom property) defined in `frontend/src/styles/global.css`: once under `:root` for light mode and once under `:root[data-theme="dark"]` for dark mode, with the same names. Components, stage and status colors, and charts refer to tokens by name; no color values appear anywhere else, and there are no per-component dark overrides.
- **Contrast:** WCAG AA in both modes (concern 16). Where a brand color is too bright or too dark for small text on a surface, a darker or lighter text variant of it is used, as a token.
- **Type:** Instrument Sans for headings and body; Instrument Serif for the display headline on the dashboard ("Open pipeline, $567K USD") and page titles; JetBrains Mono for money, percentages, counts and dates in tables.
- **Surfaces:** panels (20px radius) and cards (14px radius) with no outlines, no single-edge borders, no gradient fills beyond at most a subtle one under the line chart.
  - Light: page `#F0F4F5`, white panels and cards, soft shadow.
  - Dark: page `#04232E`, black panels and cards; they stand apart from the page by color, with shadows kept faint. Dialogs and side panels sit over a darker scrim.
- **Ink:** light mode Midnight `#073B4C`; dark mode Sea Mist `#CDD8DB`. Secondary text is the ink at lower opacity, never below AA on its surface.
- **Stage colors:** New Cerulean (`#0E7A9E` for solid blocks and marks, concern 16), Qualified Marigold `#FFC145`, Proposal Coral `#F78C6B`, Negotiation Midnight `#073B4C` (Sea Mist in dark mode, concern 15), Won Sea Green `#06D6A0`, Lost grey (from Midnight in light mode, from Sea Mist in dark). Tags use a tint of the color with text in a readable variant: in light mode a light tint with darkened text, in dark mode a deep tint with lightened text (Sea Green and Marigold are darkened on light and lightened on dark, per the brand). On solid stage blocks, New takes white text, Negotiation white in light mode and Midnight in dark, the others Midnight.
- **Status colors:** Lead Marigold, Qualified Cerulean, Customer Sea Green, as tags in the same way as stages.
- **Alert:** Raspberry `#EF476F` only for late deals, overdue follow-ups and delete buttons, in both modes; behind white text it is the darker `#D93259` (concern 16).
- **Primary buttons:** Sea Green pills with Midnight text, in both modes. Secondary: pills in the panel color with ink text (white and Midnight in light mode, black and Sea Mist in dark).
- **Dashboard layout (mockup B):** a hero panel with the open pipeline headline, then expected revenue, won this month and overdue follow-ups figures, then the stage band: one block per open stage, as wide as its share of open value, showing value, count and expected revenue. Below it the revenue line chart and deals-won bar chart side by side, then the stepped funnel beside the follow-ups, then recent activity across the full width in two columns.
- **Pipeline layout (mockup B):** board totals beside the serif title; each column headed by a solid block in its stage color showing count, value and expected revenue; cards with a probability bar in the stage color; late cards with a Raspberry outline and "Late" tag; Add deal at the foot of each column.
- **Charts:** line chart in Midnight with Sea Green points, bar chart in Sea Green with the current month in Midnight (its subtitle names Sea Mist in dark mode), funnel as stepped bars in stage colors; light gridlines, Mono axis labels, tooltips with money and counts. In dark mode Sea Mist takes Midnight's place, gridlines and axis labels use the dark ink, and tooltips use the dark panel. Charts redraw in the new colors the moment the mode changes.
- **Messages:** toasts, form messages and the empty states use the same tokens, so they follow the mode.
- **Tone:** short plain labels ("Add deal", "Log activity", "Mark done"), no exclamation marks, no jargon. Dates as "27 Nov 2026", always with the year, except that "Today" and "Yesterday" stand in for those days; the dashboard's hero line names the weekday first ("Wednesday 2 Dec 2026"); times as "14:30".
- **Mockups:** three directions in `docs/mockups/`, each with a dashboard and a pipeline screenshot beside the HTML. They share the same sample figures (`shared.js`). The mockups load fonts from Google Fonts for convenience; the app bundles them (concern 1). **Mockup B, Stage band, was chosen on 2026-11-27** and is the reference for the build's layout and styling.
  - **A, Steady** (`a-steady.html`): dark Midnight sidebar, four summary tiles, line chart beside a horizontal-bar funnel, then deals won, follow-ups and recent activity in three panels. Board columns are grey lanes with a stage dot and white cards.
  - **B, Stage band** (`b-stage-band.html`): no sidebar, pill tabs across the top. The dashboard opens with a large Instrument Serif headline and a band showing each open stage's share of the pipeline, then the charts, a stepped funnel and follow-ups. Board column headers are solid stage-colour blocks, and cards have a probability bar and a Raspberry outline when late.
  - **C, Night desk** (`c-night-desk.html`): narrow icon rail. The dashboard opens with a Midnight panel holding expected revenue and the revenue line chart, followed by deals won, a tapered funnel and follow-ups. Board columns are tinted in their stage colour, and late cards have a pale Raspberry fill.

### Testing

- **Backend (pytest):** rules (probabilities, hand-set probability kept, close date on Won/Lost, late, expected revenue), each endpoint, delete effects R30–R32, activity auto-link R26, stage-change entries, move and renumbering, dashboard figures against a small known dataset, seed produces the required spread.
- **Frontend (Vitest):** money and date formatting, late and expected-revenue helpers, board totals after a move, DataTable search and sort, ConfirmDialog text, the theme helpers (default light, stored choice read and written, unreadable storage falls back to light), and the contrast of the token pairs used for text in both modes against AA.
- **End-to-end (Playwright, installed Chrome):** the config starts the backend and frontend on their own ports with a fresh temporary database seeded with the sample data. Journeys: land on dashboard with data; add, search, sort, edit, delete each record type with the confirm text; contact status filter; record pages show links; log an activity on a deal and see it on the contact; mark a follow-up done and see the dashboard change; drag a card across columns and within a column, refresh and see it stay, check totals and the deals list; add a deal in a column; mark a deal Won and see the dashboard; late deal styling; switch to dark mode, see it on another section, reload and see it kept, then switch back to light and see that kept too. Every test fails on any console error.
- Tests never touch `data/accountable.db`.
