# Spec: Platform

How Accountable runs and is built: the general requirements, the architecture, the repo, the scripts, the libraries and the conventions the API and the frontend share. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

11. **"Today" and dates.** *Answer:* "today" is the computer's local date, worked out in the browser and sent to the API with requests that depend on it. Close dates and follow-up dates are plain dates; an activity's "when it happened" is a date and time. (API)
22. **Seeing what teammates change.** Several people now work on the same data, and a screen only shows what it last loaded. *Answer:* no live updates. A page loads fresh data when it opens, after any change you make, and when you come back to the browser tab, so a teammate's change shows then. When two people edit the same record, the last save wins. Saving to a record someone else has deleted says so with a toast. (Data flow)
26. **New dependencies.** The intent allows a new dependency only when the plan makes the case. *Answer:* this change needs four, and the plan makes the case for each: `psycopg` (the Postgres driver SQLAlchemy needs), `alembic` (the migrations that run at startup, R77), `PyJWT` with its `crypto` extra (checking Supabase's signed tokens) and `@supabase/supabase-js` (signing in and renewing the session in the browser). `.env` is read with `python-dotenv`, which `uvicorn[standard]` already installs; it's declared in `pyproject.toml` too, since the code imports it. The Copilot adds none: `httpx`, already used by the backend's tests, moves from the development dependencies to the backend's own, to call OpenRouter and to make the Copilot's lookups through the app's API in the same process (concern 27). It uses no OpenRouter or OpenAI SDK, since OpenRouter's API is plain HTTP, and the frontend adds nothing. (Libraries)

## Requirements

### General

- **R1** A small team shares one Accountable on the web. Everyone signs in (`sign-in.md`) and works on the same organizations, contacts, deals and activities.
- **R2** `npm run dev` starts the backend and frontend together, on the local SQLite file with local sign-in (R70), and prints the URL. Opening it shows the sign-in screen, then the dashboard.
- **R3** The deployed app and `npm start` need an internet connection, for Supabase. `npm run dev` and the tests need none once installed, except that the Copilot needs one to reach OpenRouter (`copilot.md`); without it, the Copilot says it couldn't answer and everything else works.
- **R4** Every change is saved to the database at once (Postgres on Supabase for the deployed app and `npm start`, the local SQLite file for `npm run dev`) and is there after a browser refresh, after a restart, and for everyone else.
- **R5** On first start, a new database is filled with the sample data. `npm run seed` wipes the local SQLite database and fills it again; it never touches Supabase.
- **R7** Not built: roles and permissions (everyone can do everything), sign-up, signing in with Google or a magic link, password reset, live updates, a full history of who changed what, moving a local database to Supabase, phone layout, AI beyond the Copilot (`copilot.md`), integrations, other currencies, extra reports, tags, custom fields, editable stages, import, export.
- **R84** A teammate's change shows on your screen the next time the page loads its data (concern 22).

## Design

### Architecture

Deployed on Render, and `npm start` on this computer (Supabase mode):

```
browser ── sign-in ─────────────────────────────▶ Supabase Auth (publishable key)
   └────── pages and /api ──▶ FastAPI (:PORT) ──▶ SQLAlchemy Core ──▶ Postgres on Supabase
                               serves frontend/dist; checks each token against Supabase's signing keys
                               └── /api/copilot ──▶ OpenRouter (OPENROUTER_API_KEY)
```

`npm run dev` and the tests (local mode):

```
browser ── React app (Vite, :5173) ──/api proxy──▶ FastAPI (:8000) ──▶ SQLAlchemy Core ──▶ SQLite file
                                                    local sign-in, no Supabase
                                                    └── /api/copilot ──▶ OpenRouter (a stand-in in the tests)
```

The Copilot's lookups go from `/api/copilot` back into the same app's API, in the same process, with the person's token; its changes go from the browser to the API after the person confirms them (`copilot.md`, concern 27).

- `frontend/`: React + TypeScript + Vite. In development Vite proxies `/api` to the backend; built, FastAPI serves it. Either way the browser sees one origin.
- `backend/`: FastAPI app. All database access through SQLAlchemy Core expressions, no raw SQL strings, except the one row-level security statement in the migrations (concern 19).
- **Sign-in modes** (concern 17): `ACCOUNTABLE_SIGN_IN` is `supabase` (the default) or `local`. Supabase mode uses `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (`deployment.md`); local mode uses the SQLite file.
- Database file (local mode): `data/accountable.db` at the repo root, git-ignored. The path comes from `ACCOUNTABLE_DB` when set; tests set it to a temporary file.
- On startup the backend runs the migrations (R77), and seeds the sample data when they created the tables. A database whose records were all deleted is not new and stays empty.
- Ports come from `ACCOUNTABLE_API_PORT` (default 8000) and `ACCOUNTABLE_WEB_PORT` (default 5173) in local mode, and from `PORT` (default 8000) in Supabase mode.

### Repo layout

```
package.json            npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock backend dependencies
render.yaml             the Render web service
backend/
  accountable/
    main.py             FastAPI app, routers, startup
    serve.py            starts Uvicorn on the API port (python -m accountable.serve)
    config.py           sign-in mode, database, Supabase and OpenRouter settings and ports, from the environment and .env
    db.py               engine, metadata, tables
    migrate.py          runs the migrations at startup, stamping a database from before them
    static.py           serves the built frontend in Supabase mode
    auth.py             token checks in both modes, the signed-in person, local sign-in
    migrations/         Alembic migrations, run at startup
    rules.py            stage probabilities, late, expected revenue, stage-change logic
    queries.py          shared Core queries, request transaction, today, errors
    seed.py             sample data (python -m accountable.seed)
    copilot/            the Copilot: tools, OpenRouter client, conversation loop
    routers/            organizations.py, contacts.py, deals.py, activities.py, dashboard.py, search.py, session.py (config, me, local sign-in), copilot.py
    schemas.py          Pydantic request and response models
  tests/                pytest
frontend/
  src/
    api/                typed fetch client and TanStack Query hooks
    auth/               config, session, sign-in in both modes
    components/         DataTable, SidePanel, ConfirmDialog, Timeline, Editors, DeleteDialogs, SearchBox, UserMenu, copilot/ (button, panel, change cards), bits (Money, tags)...
    pages/              SignIn, Dashboard, Organizations, OrganizationPage, Contacts, ContactPage, Deals, DealPage, Pipeline
    lib/                money and date formatting, stage colors, initials, theme (Light, Dark or System: read, apply, remember, follow the device)
    styles/global.css   the color tokens for both modes, and the styles
    styles/sign-in.css, attribution.css   the sign-in screen and "who added it", tokens only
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
| `npm run dev` | starts backend (`uv run python -m accountable.serve`) and frontend (`vite`) together with `concurrently`, in local mode |
| `npm run build` | builds the frontend into `frontend/dist` |
| `npm start` | runs the built app in Supabase mode, one server on `PORT`, as Render does (R78) |
| `npm test` | `vitest run --coverage`, then `uv run pytest --cov`, then `playwright test`; stops at the first failure; under 80% unit coverage fails |
| `npm run check` | `check:static` (the `lint:*` and `types:*` scripts and `secrets`), then `npm test`, with `npm-run-all2`, carrying on past a failure and failing at the end |
| `npm run check:quick` | the same without `test:e2e` |
| `lefthook.yml` | pre-commit: Prettier and ruff format on the staged files (re-staged), then ESLint, ruff check, `tsc`, `ty`, `gitleaks git --pre-commit --staged`; installed by `postinstall` |
| `.claude/settings.json` | Claude Code hooks: Stop runs `.claude/hooks/check-on-stop.mjs`, PreToolUse runs `.claude/hooks/protect-env.mjs` |
| `npm run format` | `prettier --write` on `frontend/`, `e2e/` and `playwright.config.ts`, then `ruff format` |
| `npm run seed` | `uv run python -m accountable.seed --reset`, in local mode, on the SQLite file only |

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
| Search dropdown | cmdk |
| Sign-in in the browser | `@supabase/supabase-js` (Supabase mode only) |
| Backend | FastAPI, SQLAlchemy Core, Pydantic, Uvicorn |
| The Copilot's calls (OpenRouter, and its lookups through the app's own API) | httpx |
| Database | SQLite (local mode and tests), Postgres on Supabase through `psycopg`; migrations with Alembic |
| Tokens and settings | PyJWT with `crypto` (checks Supabase's tokens, signs local ones); `.env` read with `python-dotenv` |
| Tests | Vitest + Testing Library, pytest + httpx TestClient, Playwright Test (`channel: "chrome"`) |
| Dev runner | concurrently, cross-env, npm-run-all2 |
| Checks | Prettier, ESLint (typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y), ruff, ty, gitleaks, `@vitest/coverage-v8`, pytest-cov |

### Data model

All tables have `id` (integer primary key, except `users`, whose id is the token's text id), `created_at` and `updated_at`. Organizations, contacts, deals and activities also have `created_by` and `updated_by` (`sign-in.md`). Each table is described in its area's file: organizations in `organizations.md`, contacts in `contacts.md`, deals in `deals.md`, activities in `activities.md`, users in `sign-in.md`.

The same tables run on SQLite and Postgres. On SQLite, foreign keys are switched on per connection (`PRAGMA foreign_keys=ON` through an engine event, set with SQLAlchemy's event API), and the same event replaces `lower()` for search (concern 20). The `SET NULL` and `CASCADE` rules give R30–R32 directly. Deletes run in one transaction.

### API

JSON over `/api`. Every request carries `Authorization: Bearer <token>`, and every route but `GET /api/health`, `GET /api/config` and local mode's `POST /api/local/sign-in` refuses one without a valid token (R65). Requests that depend on "today" take `?today=YYYY-MM-DD` from the browser; when it's missing the server's local date is used. Errors return `{ "detail": "…" }` with 401, 404 or 422. Request bodies with a field the API doesn't know get 422.

Organizations, contacts, deals and activities come back with `created_at`, `updated_at`, `created_by_name` and `updated_by_name` (`sign-in.md`). Each area's file lists its routes: `organizations.md`, `contacts.md`, `deals.md`, `pipeline.md`, `activities.md`, `dashboard.md`, `search.md` and `sign-in.md`.

### Frontend

**Routes:** signed out, every route shows the sign-in screen (R63). Signed in: `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Unknown routes show a plain "Page not found" with a link to the dashboard.

**Data flow:** TanStack Query holds server data. Every mutation refreshes all queries when it settles (small data makes that cheap), so all screens reflect a change without a manual refresh; a change confirmed on a Copilot card is one of them. The Copilot's conversation is held outside TanStack Query, in memory, and signing out clears it too (`copilot.md`, concern 28). Queries also reload when the browser tab comes back into focus, so teammates' changes show (R84, concern 22). Signing out clears the cache. The pipeline uses an optimistic update on drop (R40); while any move is saving it ignores server data, and a failed move puts back only that card, with a toast. Other saves that fail say so with a toast or a message in the form.
