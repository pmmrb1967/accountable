# Plan: building the Accountable MVP

Built from `intent.md` in this folder and `docs/spec.md`. Requirement numbers (R1–R57) and concern numbers refer to the spec. The look follows mockup B, `docs/mockups/b-stage-band.html`, and the brand skill.

## Files that change

Everything is new except the docs and `.gitignore`.

### Repo root

| File | Purpose |
| --- | --- |
| `package.json` | npm workspaces `["frontend"]`; scripts `dev`, `test`, `test:unit`, `test:api`, `test:e2e`, `seed`, `postinstall` (`uv sync`); dev dependencies `concurrently`, `cross-env`, `@playwright/test` |
| `package-lock.json` | lock file |
| `pyproject.toml` | Python project `accountable`, `requires-python = ">=3.12,<3.13"`; dependencies `fastapi`, `uvicorn[standard]`, `sqlalchemy>=2`, `pydantic>=2`; dev group `pytest`, `httpx` |
| `uv.lock` | lock file |
| `.python-version` | `3.12`, so uv installs and uses 3.12 even where 3.13 is the system Python |
| `.gitignore` | add `data/*.db`, `data/*.db-*` |
| `data/.gitkeep` | keeps the database folder in git |
| `.mcp.json` | Playwright MCP server, pinned version, so a coding agent can drive the app in a browser for the walk-through and reviews (dev only) |

### Backend (`backend/`)

| File | Purpose |
| --- | --- |
| `backend/accountable/__init__.py` | package |
| `backend/accountable/config.py` | database path from `ACCOUNTABLE_DB` (default `data/accountable.db`), API port |
| `backend/accountable/db.py` | engine, `PRAGMA foreign_keys=ON` on every connection, `MetaData` with the four tables, `create_all`, `is_empty()` |
| `backend/accountable/rules.py` | stage list and probabilities, `is_late`, `expected_revenue`, `apply_stage_change`, position midpoint and renumbering |
| `backend/accountable/schemas.py` | Pydantic create, update and response models |
| `backend/accountable/queries.py` | shared Core queries: list with joins, timelines, counts for delete impact |
| `backend/accountable/routers/organizations.py` | R8, R18, R21, R30 |
| `backend/accountable/routers/contacts.py` | R9, R18, R22, R31 |
| `backend/accountable/routers/deals.py` | R10, R18, R23, R32–R36, move endpoint (R39) |
| `backend/accountable/routers/activities.py` | R11, R25–R29 |
| `backend/accountable/routers/dashboard.py` | R43–R49 |
| `backend/accountable/main.py` | FastAPI app, routers under `/api`, startup creates tables and seeds when empty (R5) |
| `backend/accountable/seed.py` | sample data built relative to a given `today` (R50–R54); `python -m accountable.seed --reset` |
| `backend/tests/conftest.py` | temporary database per test, `TestClient`, fixed `today` |
| `backend/tests/test_rules.py`, `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_activities.py`, `test_move.py`, `test_dashboard.py`, `test_seed.py` | see Proof |

### Frontend (`frontend/`)

| File | Purpose |
| --- | --- |
| `frontend/package.json` | React, React DOM, React Router, TanStack Query, TanStack Table, Recharts, `@dnd-kit/core`, React Hook Form, Zod, `@hookform/resolvers`, Radix Dialog / Dropdown Menu / Popover, cmdk (combobox), Lucide, date-fns, Sonner, the three `@fontsource` fonts; dev: Vite, TypeScript, Vitest, Testing Library, jsdom |
| `frontend/vite.config.ts` | React plugin, `/api` proxy to the API port, ports from `ACCOUNTABLE_WEB_PORT` / `ACCOUNTABLE_API_PORT`, Vitest config |
| `frontend/tsconfig.json`, `frontend/index.html` | standard |
| `frontend/src/main.tsx` | fonts, global styles, QueryClient, router, Toaster |
| `frontend/src/styles/global.css` | brand colors and surfaces as CSS variables, radii, type scale from mockup B |
| `frontend/src/lib/money.ts`, `dates.ts`, `stages.ts`, `deals.ts` | formatting, stage colors and probabilities, `isLate`, `expectedRevenue`, board totals |
| `frontend/src/api/client.ts`, `types.ts`, `hooks.ts` | typed fetch, TanStack Query hooks and mutations with invalidation; sends `today` |
| `frontend/src/components/AppShell.tsx` | top bar, pill tabs, Add button slot |
| `frontend/src/components/DataTable.tsx` | search, sort, row actions, empty state (R13–R16, R20) |
| `frontend/src/components/SidePanel.tsx`, `ConfirmDialog.tsx`, `Combobox.tsx` | shared UI |
| `frontend/src/components/bits.tsx` | small display pieces: `Money`, `StageTag`, `StatusTag`, `LateTag`, loading and error states |
| `frontend/src/components/Editors.tsx`, `DeleteDialogs.tsx`, `RecordTimeline.tsx` | add/edit side panels, delete dialogs with impact text, timeline panel with log, edit, delete and mark done |
| `frontend/src/components/Timeline.tsx`, `ActivityForm.tsx` | R25–R29 |
| `frontend/src/components/forms/OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx` | add and edit forms with Zod validation |
| `frontend/src/pages/Dashboard.tsx` | R43–R49: hero and stage band, revenue and deals-won charts, funnel, follow-ups, recent activity, as components in one file |
| `frontend/src/pages/Organizations.tsx`, `OrganizationPage.tsx`, `Contacts.tsx`, `ContactPage.tsx`, `Deals.tsx`, `DealPage.tsx` | tables and record pages |
| `frontend/src/pages/Pipeline.tsx` | R37–R42: board, columns and cards, as components in one file |
| `frontend/src/pages/NotFound.tsx` | unknown routes |
| `frontend/src/**/*.test.ts(x)` | see Proof |

### End-to-end (`e2e/`)

| File | Purpose |
| --- | --- |
| `playwright.config.ts` (repo root) | `channel: "chrome"`, `webServer` entries that seed a temporary database and start the API on 8100 and Vite on 5180 |
| `e2e/fixtures.ts` | fails any test on a console error or warning (R55); reseeds before each test file |
| `e2e/dashboard.spec.ts`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `activities.spec.ts`, `pipeline.spec.ts` | see Proof |

### Docs

| File | Change |
| --- | --- |
| `docs/STATUS.md` | how to install, run, test and reseed; progress after each phase |
| `docs/spec.md` | only if a decision changes during the build |

## Order of work

Each phase ends with its tests passing and a commit. Phases 1–4 are backend only; phases 5–9 build the screens on a working API.

### Phase 0: Scaffold

1. Root `package.json` with workspaces and scripts; `pyproject.toml`, `.python-version`, `uv sync`.
2. `frontend/` from the Vite React TypeScript template, trimmed.
3. `main.py` with `GET /api/health`; Vite proxy.
4. `npm run dev` runs both with `concurrently` (`uv run uvicorn accountable.main:app --app-dir backend --port …` and `npm run dev -w frontend`).
5. One placeholder test in each runner so `npm test` runs all three.

*Done when:* `npm install` then `npm run dev` shows the placeholder page, which reads `/api/health`, on Windows, and `npm test` passes.

### Phase 1: Data model and rules

1. `db.py` tables exactly as the spec's data model, with check constraints and the foreign-key pragma.
2. `rules.py`: probabilities, `is_late`, `expected_revenue`, `apply_stage_change` (concern 7, R33, R34, R29), position helpers.
3. `test_rules.py`.

### Phase 2: CRUD API

1. Schemas, then organizations, contacts, deals and activities routers, with list, get (with linked records and timeline), create, patch, delete, and `delete-impact`.
2. Deal create puts the deal at the top of its stage; patch runs `apply_stage_change` when the stage changes.
3. Activity create links the deal's main contact (R26); `stage_change` activities can't be created, edited or deleted (concern 4).
4. `POST /api/deals/{id}/move` with midpoint position and renumbering, in one transaction.
5. Tests for each router and for the delete rules R30–R32.

### Phase 3: Dashboard API

1. `GET /api/dashboard?today=`: tiles, 12 months of won count and revenue (zeros included), cumulative funnel (concern 3), 10 recent activities, follow-ups grouped Overdue / Today / Coming up within 14 days (concern 10).
2. `test_dashboard.py` against a small hand-built dataset with known answers.

### Phase 4: Sample data

1. `seed.py` builds the data from a `today` argument (concern 12): organizations, contacts, deals with consistent stage-change history, activities and follow-ups, in the amounts R50–R54 ask for.
2. Startup seeds an empty database; `npm run seed` wipes and reseeds.
3. `test_seed.py` checks the spread: every stage and status, wins in at least 10 of the last 12 months, 3–4 late deals, overdue and upcoming follow-ups, stage-change history consistent with stages.

### Phase 5: Frontend foundation

1. Tokens and global styles from mockup B; fonts from `@fontsource` (concern 1).
2. `AppShell` with the pill tabs and routes for every page (placeholders for now).
3. API client, types, hooks; `today` from the browser's local date (concern 11).
4. `money`, `dates`, `stages`, `deals` helpers with tests (concern 13).
5. `DataTable`, `SidePanel`, `ConfirmDialog`, `Combobox`, tags, `Money`, with tests.

### Phase 6: Tables and forms

1. Organizations, Contacts (with status filter and counts) and Deals tables with the R18 columns.
2. Add and edit forms in the side panel; delete with the impact text (R17, concern 5).
3. Late deals marked in the table (R19).

### Phase 7: Record pages and activities

1. Organization, contact and deal pages (R21–R24), with links between them.
2. `Timeline` and `ActivityForm`: log, edit, delete, mark done; stage-change entries read-only.
3. Stage track on the deal page that changes stage (R23).

### Phase 8: Pipeline board

1. Six columns with headers in solid stage colors and their totals; board totals beside the title.
2. `DealCard` with probability bar, late outline and tag.
3. dnd-kit: drag between and within columns, with the drop position sent as `before_id` / `after_id`. Optimistic update of cards and totals, rollback and toast on failure (R40).
4. Add deal at the foot of each column opens the form with that stage (R41). Click opens the deal page (R42).

### Phase 9: Dashboard

1. Hero panel with the serif headline, three figures and the stage band.
2. Revenue line chart and deals-won bar chart (Recharts), stepped funnel, follow-ups with Mark done, recent activity.
3. Compare with the mockup B screenshot by eye.

### Phase 10: End-to-end tests and the walk-through

1. Playwright config and the specs listed in Proof.
2. `npm test` from a clean clone on Windows.
3. A person uses every section and action in Chrome, checks each screen against mockup B, and watches the console (R57). Fix what they find.
4. Update `docs/STATUS.md` with how to run, test and reseed, and what is done.

## Risks

| Risk | Why it matters | What we do |
| --- | --- | --- |
| Drag and drop with exact positions | Riskiest step. Cards must stay exactly where dropped, across and within columns, after a refresh (R39). dnd-kit's multi-container sorting is fiddly: drop indexes are easily off by one when the card is moved within its own column, and drops on empty columns need their own droppable. | Keep the board state as `{stage: id[]}` and compute `before_id` / `after_id` from the final array, not from pixel positions. Midpoint positions on the server, renumbering when gaps get tiny. Backend tests for every move case, e2e tests for top, middle and bottom drops in the same and another column, with a refresh. |
| Optimistic totals drift from the server | Totals change before the server replies (R40); a mismatch would show wrong figures. | Use the same rule helpers as the backend (tested on the same cases) and refetch the board after every move. |
| Dates and "today" | Late deals, follow-up groups and the 12-month range depend on today; time zones and test dates can make results flaky. | Plain dates for close and follow-up dates; the browser sends `today`; backend functions take `today` as an argument; tests pass a fixed date. The e2e seed uses the real date and the tests assert relative facts (such as "a late deal shows Late"), not fixed values. |
| SQLite foreign keys are off by default | Without the pragma, the delete rules R30–R32 silently don't happen. | Set the pragma in a connect event listener; tests check each delete rule. |
| Cross-platform commands | Must work on Windows, Mac and Linux with one command (R2). Shell syntax such as `VAR=x cmd` or `&&` chains in npm scripts behave differently on Windows. | Use `cross-env` and `concurrently`; no shell-specific syntax; check every script on Windows (this machine) during each phase. |
| Python version | The stack says 3.12; this machine has 3.13 as its system Python. | `.python-version` and `requires-python` make uv install and use 3.12. |
| Console errors | R55 fails on any console warning; Recharts warns when a chart renders at zero width, and React warns about missing keys and act(). | Give every chart's container a fixed height; the e2e fixture fails on any console error or warning, so they show up early. |
| Tests touching real data | `npm test` must never change `data/accountable.db`. | Every test runner sets `ACCOUNTABLE_DB` to a temporary file; Playwright uses its own ports so it never meets a running `npm run dev`. |
| Offline use | Google Fonts or a CDN would break the app with no internet (R3). | Fonts from `@fontsource`, all libraries bundled; the walk-through in Phase 10 runs with the network off. |
| Scope creep | Features outside the intent (R7) cost time. | Build only what the spec lists; record new ideas in `docs/STATUS.md`. |

**Decided against:** an ORM (the stack says SQLAlchemy Core); storing `is_late` or expected revenue (computed on read, so they can't go stale); Tailwind or a component kit such as MUI (mockup B's look is easier with plain CSS and Radix primitives); polling or websockets (one user, so refetching after mutations is enough); an Alembic migration setup (no existing data to migrate in the MVP).

## Proof

`npm test` runs all three suites and fails if any test fails. Each runner uses a temporary database.

### Backend unit tests (pytest)

- **Rules:** each stage's probability; a stage change sets the stage's probability; a hand-set probability in the same edit wins; a probability set by hand is replaced at the next stage change; Won and Lost set the close date to today; leaving Won keeps the close date; `is_late` for open, Won, Lost, no close date, today and yesterday; expected revenue rounding.
- **Organizations, contacts, deals:** create with only the required fields; missing name or value gives 422; list, get, patch; search and sort are frontend-only, so not tested here; get includes linked records and timeline newest first.
- **Delete rules:** deleting an organization keeps its contacts and deals with no organization; deleting a contact deletes their activities, including ones also on deals, and keeps their deals with no main contact; deleting a deal deletes its activities, including stage changes; `delete-impact` counts match.
- **Activities:** logging on a deal links its main contact; logging on a deal with no main contact links the deal only; a later main-contact change doesn't move old activities; `stage_change` can't be created, edited or deleted by hand; mark done.
- **Stage changes:** a patch or move to a new stage adds exactly one "Moved from X to Y" entry; reordering within a column adds none.
- **Move:** to an empty column, top, middle and bottom of another column, up and down within the same column; positions stay ordered; renumbering when the gap gets tiny.
- **Dashboard:** with a hand-built dataset and fixed today, the tiles, the 12 months (zeros included, current month last), the funnel values, the 10 most recent activities and the follow-up groups have the expected values; marking a deal Won or adding a follow-up changes them.
- **Seed:** the counts and spread R50–R54 ask for; reseeding wipes changes.

### Frontend unit tests (Vitest)

- `money`: `$12,500 USD`, `$1.2M USD`, `$0 USD`.
- `dates`: display format, today from the local date.
- `deals`: `isLate`, `expectedRevenue`, board and column totals before and after moving a deal.
- `DataTable`: search filters rows case-insensitively; heading clicks sort ascending, descending, then off; the empty search message.
- `ConfirmDialog`: shows the record name and the impact text for each record type.
- Forms: required fields block saving and show a message.

### End-to-end tests (Playwright, installed Chrome)

Every test fails on any console error or warning.

- **Dashboard:** opens at `/` with sample data; line chart, bar chart, stage band and funnel visible; figures match the API; mark a follow-up done and it leaves the list; mark a deal Won and Won this month and the charts change.
- **Organizations:** add, search, sort by a column, edit, delete with the confirm text; its contacts and deals remain with no organization; its page shows contacts, deals and the combined timeline.
- **Contacts:** add a lead with only a name; filter by each status; edit; delete with the confirm text, and their deals now show no main contact; contact page links to the organization.
- **Deals:** add with name and value only; search; sort by value and close date; edit; a late deal shows Late in the table; delete with the confirm text.
- **Activities:** log a call with a follow-up on a deal and see it on the deal and its main contact's timeline, newest first, and on the dashboard; edit and delete it; change a deal's stage and see the "Moved from…" entry on the deal and in recent activity.
- **Pipeline:** drag a card to another column and see stage, probability and the totals change at once, then on the Deals table; drop a card at the top, middle and bottom of a column, and higher and lower in its own column, refresh and see it where it was dropped; add a deal in a column and see it at that stage; late cards show the tag; refresh keeps everything.
- **Persistence:** a change survives a page refresh. Restart and reset are checked by hand in the walk-through.

### By hand (R57)

- Fresh clone, `npm install`, `npm run dev`, open the URL and land on the dashboard with sample data.
- Every section and action above in Chrome, each screen compared with mockup B, the console open.
- Stop and restart the app and see every change still there; `npm run seed` brings back the sample data.
- Repeat a few screens with the network off.
