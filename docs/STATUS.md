# Status

The MVP is built from `docs/changes/mvp/plan.md` (phases 0–9). The end-to-end walk-through by a person (R57) is still to do.

## How to run it

You need Node.js 24 or later and [uv](https://docs.astral.sh/uv/). uv installs Python 3.12 by itself.

```
npm install        # installs the frontend and the backend (runs uv sync)
npm run dev        # starts the API and the web app
```

Open http://localhost:5173. The first start creates `data/accountable.db` and fills it with the sample data.

- `npm run seed` wipes the database and fills it with fresh sample data, dated around today.
- `npm test` runs the frontend unit tests (Vitest), the backend tests (pytest) and the end-to-end tests (Playwright, in the installed Google Chrome). The tests use their own database and ports, so they never touch your data.
- If port 5173 or 8000 is already taken, set `ACCOUNTABLE_WEB_PORT` or `ACCOUNTABLE_API_PORT`, for example `ACCOUNTABLE_WEB_PORT=5300 npm run dev` (on Windows PowerShell: `$env:ACCOUNTABLE_WEB_PORT=5300; npm run dev`).
- `ACCOUNTABLE_DB` points the app at another database file.

## Log

- 2026-11-26: Clarified `docs/intent.md` (delete behaviour, stage probabilities, activity links, close dates on Won/Lost, late deals, required fields, dashboard range, organization timeline).
- 2026-11-27: Wrote `docs/spec.md` (requirements R1–R57, design, and 13 concerns, all answers agreed).
- 2026-11-27: Made three mockups of the dashboard and pipeline in `docs/mockups/` (A Steady, B Stage band, C Night desk), with screenshots. Mockup B (Stage band) chosen and recorded in `docs/spec.md`.
- 2026-11-27: Wrote `docs/plan.md` (files that change, eleven phases, risks, proof). No code yet.
- 2026-11-27: Built phases 0–9: scaffold, data model and rules, CRUD API, dashboard API, sample data, frontend foundation, tables and forms, record pages and activities, pipeline board, dashboard.
- 2026-11-27: Phase 10: full test run green (58 unit, 105 API, 27 end-to-end). `npm test` now works while `npm run dev` is open.
- 2026-11-27: Whole-branch review. Fixed: saving a deal as Won or Lost from the edit form kept the old close date, so the win never reached the dashboard; and a card dropped on the board jumped back until the server replied. Tests cover both.

- 2026-11-27: Second review (docs/REVIEW.md). Fixed: activity descriptions over 200 characters were refused by the API (now up to 5000, as the form allows); `/contacts?status=` with an unknown status crashed the page (now shows All); the deal form now sends the close date only when the user changed it, so a date they set when marking a deal Won or Lost is kept, and an untouched one becomes today. Tests cover all three (60 unit, 108 API, 28 end-to-end).
- 2026-11-27: Fixes from the third review. A deal created as Won or Lost (such as with Add deal in the Won column) now takes today as its close date, so it counts on the dashboard. On the board, a second drop made while the first is still saving no longer jumps back, and a failed move puts back only that card. The stage track, Mark done and deleting an activity now say so when the save fails. Re-typing a deal's close date to the same day counts as setting it. Removed the unused `@dnd-kit/sortable` and `@dnd-kit/utilities`, pinned the Playwright MCP server to 0.0.85, and brought `docs/spec.md` and `docs/plan.md` in line with the code (R34, R43, file layout, libraries). Tests: 62 unit, 112 API, 29 end-to-end.
- 2026-11-28: Reorganized the docs for future changes. `docs/spec.md` now describes the whole product as it is today, including the problem statement, and is the reference. The MVP's `intent.md` and `plan.md` moved to `docs/changes/mvp/`; each later change gets its own `docs/changes/<branch name>/`. `AGENTS.md` and `docs/REVIEW.md` updated to match. No code changed.

## Ideas for later

(Add ideas here while using the app.)
