# Spec: Platform

How Accountable runs and is built: the general requirements, the architecture, the repo, the scripts, the libraries and the conventions the API and the frontend share. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

11. **"Today" and dates.** *Answer:* "today" is the computer's local date, worked out in the browser and sent to the API with requests that depend on it. Close dates and follow-up dates are plain dates; an activity's "when it happened" is a date and time. (API)

## Requirements

### General

- **R1** One user, on their own computer, no sign-in.
- **R2** `npm run dev` starts the backend and frontend together and prints the URL. Opening it lands on the dashboard.
- **R3** The app needs no internet connection once installed.
- **R4** Every change is saved to the SQLite database at once and is there after a browser refresh and after a restart.
- **R5** On first start, a new database is filled with the sample data. `npm run seed` wipes the database and fills it again.
- **R7** Not built: sign-in, accounts, following the device's own light or dark setting, phone layout, AI, integrations, other currencies, extra reports, tags, custom fields, editable stages, import, export.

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
  spec.md               the product as it is today: summary and index
  specs/                the spec's detail, one file per product area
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

All tables have `id` (integer primary key), `created_at` and `updated_at`. Each table is described in its area's file: organizations in `organizations.md`, contacts in `contacts.md`, deals in `deals.md`, activities in `activities.md`.

SQLite foreign keys are switched on per connection (`PRAGMA foreign_keys=ON` through an engine event, set with SQLAlchemy's event API). The `SET NULL` and `CASCADE` rules give R30–R32 directly. Deletes run in one transaction.

### API

JSON over `/api`. Requests that depend on "today" take `?today=YYYY-MM-DD` from the browser; when it's missing the server's local date is used. Errors return `{ "detail": "…" }` with 404 or 422.

Each area's file lists its routes: `organizations.md`, `contacts.md`, `deals.md`, `pipeline.md`, `activities.md` and `dashboard.md`.

### Frontend

**Routes:** `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Unknown routes show a plain "Page not found" with a link to the dashboard.

**Data flow:** TanStack Query holds server data. Every mutation refreshes all queries when it settles (one user and small data make that cheap), so all screens reflect a change without a manual refresh. The pipeline uses an optimistic update on drop (R40); while any move is saving it ignores server data, and a failed move puts back only that card, with a toast. Other saves that fail say so with a toast or a message in the form.
