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
- `npm run check` runs every check: Prettier, ESLint, ruff, the complexity limit, `tsc`, `ty`, gitleaks and `npm test` with at least 80% unit-test coverage. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting. gitleaks isn't an npm package: install it once (`winget install Gitleaks.Gitleaks` on Windows, `brew install gitleaks` on Mac, or a release from github.com/gitleaks/gitleaks) and open a new terminal.
- Git hooks (lefthook, installed by `npm install`): before each commit, the staged files are formatted (Prettier, ruff format) and re-staged, then ESLint, ruff check, `tsc`, `ty` and gitleaks (on the staged changes) run. The tests are left to `npm run check`. Skip the hook once with `LEFTHOOK=0 git commit ...`.
- Claude Code hooks (`.claude/settings.json`): when Claude finishes a turn, `npm run check:quick` runs and any failure goes back to Claude to fix, once per turn. Claude can't edit `.env` with its file tools or shell. Review or turn them off with `/hooks`.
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
- 2026-11-28: Added `npm run check`, `npm run check:quick` and `npm run format`: Prettier, ESLint (TypeScript, React Hooks, accessibility, complexity 15), ruff format and check (C901 at 15), `tsc`, `ty`, gitleaks, and the tests with an 80% unit-coverage floor. Formatted the code and fixed what the checks found: autofocus now goes through the side panel's open focus, the combobox has `aria-controls`, the pipeline card is an explicit `role="button"`, the deal form keeps its "typed" flags in state, not refs, inserts return their ids through `db.insert_row`, and the dashboard's totals are typed. Frontend unit coverage went from 30% to 97.5% (209 unit, 112 API, 29 end-to-end tests).
- 2026-11-30: Added hooks. A lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks. Two Claude Code hooks: a Stop hook that runs `npm run check:quick` and sends failures back once, and a PreToolUse hook that blocks edits to `.env`.
- 2026-11-30: Added GitHub Actions CI (`.github/workflows/ci.yml`): on every push to any branch, one `check` job runs gitleaks over the whole history and the working tree first, then installs Node 24 and uv and runs `npm run check` in the runner's Google Chrome. On a failure it uploads the Playwright HTML report and traces. Playwright writes the HTML report only when `CI` is set.
- 2026-12-01: Added `docs/IMPROVE.md`, the steps for improving the harness at Deploy (after the review fixes, before the merge), and pointed to it from `AGENTS.md`.
- 2026-12-01: Dark mode (`docs/changes/dark-mode/`). Every color is now a token in `global.css`, with a light block and a dark block holding the same names. Stage, status, chart and toast colors all read from them. A moon/sun toggle at the far right of the top bar switches the mode at once and remembers it in localStorage (`accountable-theme`); an inline script in `index.html` applies it before the first paint. Charts redraw in the new colors. Light mode was pixel-identical after the token move; then, as agreed, it got small AA fixes (spec concern 16): secondary and faint text and axis labels at 72% Midnight, a darker Cerulean behind white text on New blocks, and a darker Raspberry behind white text. New tests: `theme.test.ts`, `contrast.test.ts` (every text pair in both modes), the toggle in `AppShell.test.tsx`, token references in `stages.test.ts`, chart colors following the mode in `Dashboard.test.tsx`, and `e2e/theme.spec.ts` (switch, other sections, panels and dialogs, reload, back to light, and the pre-paint script on its own). Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`. After review: concern 16 no longer claims 3:1 for control edges (form fields and secondary buttons never had it; WCAG 1.4.11 doesn't require it), the contrast test also checks the Raspberry late-card outline, and concern 2 points to concerns 15 and 16.
- 2026-12-02: Harness improved after dark mode. The spec had twice said things the code didn't (a stale concern 2, and a 3:1 rule for control edges that nothing met). `AGENTS.md` now says to update every place in the spec that states a changed fact, and to write only rules the code meets and a test proves. `docs/REVIEW.md`'s spec pass now also checks new spec rules against the code and looks for older lines they contradict. `docs/IMPROVE.md` now says where to look for what went wrong, counts repeats across changes through this log, and asks for this log entry.

## Ideas for later

(Add ideas here while using the app.)
