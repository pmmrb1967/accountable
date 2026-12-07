# Spec: Quality and testing

The checks, the hooks and the tests that keep Accountable working. Part of the spec; `docs/spec.md` has the summary and the index.

## Requirements

- **R55** No errors or warnings in the browser console on any screen or action.
- **R56** `npm test` runs frontend unit tests, backend unit tests and Playwright end-to-end tests against a database of their own, and fails if any fails. Unit-test coverage is at least 80% for the frontend and the backend.
- **R58** `npm run check` runs every check and fails if any fails: Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend, ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint `complexity`, ruff `C901`), `tsc` and `ty` type checks, gitleaks over the repo and its history (the git-ignored `.env` is allowed), and `npm test`. `npm run check:quick` does the same without the end-to-end tests. `npm run format` fixes the formatting.
- **R59** Hooks keep the checks close to the work: a lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks, without the tests. In Claude Code, finishing a turn runs `npm run check:quick` and sends a failure back once (the next stop goes through, so it can't loop), and any edit to `.env` is refused.
- **R57** Before a change is called done, a person uses every section and action it touches in a real browser, the way a salesperson would, and checks each screen by eye with the console open. Passing tests is necessary but not enough.

## Design

### Testing

- **Backend (pytest):** rules (probabilities, hand-set probability kept, close date on Won/Lost, late, expected revenue), each endpoint, delete effects R30–R32, activity auto-link R26, stage-change entries, move and renumbering, dashboard figures against a small known dataset, seed produces the required spread.
- **Frontend (Vitest):** money and date formatting, late and expected-revenue helpers, board totals after a move, DataTable search and sort, ConfirmDialog text, the theme helpers (default light, stored choice read and written, unreadable storage falls back to light), and the contrast of the token pairs used for text in both modes against AA.
- **End-to-end (Playwright, installed Chrome):** the config starts the backend and frontend on their own ports with a fresh temporary database seeded with the sample data. Journeys: land on dashboard with data; add, search, sort, edit, delete each record type with the confirm text; contact status filter; record pages show links; log an activity on a deal and see it on the contact; mark a follow-up done and see the dashboard change; drag a card across columns and within a column, refresh and see it stay, check totals and the deals list; add a deal in a column; mark a deal Won and see the dashboard; late deal styling; switch to dark mode, see it on another section, reload and see it kept, then switch back to light and see that kept too. Every test fails on any console error.
- Tests never touch `data/accountable.db`.
