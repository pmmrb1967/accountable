# Plan: sign-in, search and a user menu

Builds `intent.md` in this folder. The product it builds is described in `docs/spec.md` and the area files in `docs/specs/`: mostly `sign-in.md`, `search.md`, `deployment.md`, `platform.md`, `look-and-feel.md` and `quality.md`, with small changes in `tables.md`, `organizations.md`, `contacts.md`, `deals.md`, `activities.md`, `dashboard.md` and `sample-data.md`. Requirement and concern numbers below refer to the spec. The plan takes concerns 17–26 with the answers the spec gives them; they still await the person's agreement, and a different answer changes the parts that name the concern.

## Files that change

Six parts. Each file belongs to exactly one part, so each part can be built by a different agent without two of them editing the same file. Where one part needs another's work, it says so under "Needs"; the API shapes in the spec are the contract between the backend and frontend parts, so neither waits for the other to start.

### Part A: backend database, settings and deploy

Owns the backend's dependencies, the settings, the tables, the migrations, the seed, the server start, serving the built frontend, and the npm scripts.

| File | Change |
| --- | --- |
| `pyproject.toml`, `uv.lock` | add `psycopg[binary]`, `alembic` and `pyjwt[crypto]` (concern 26), all three here so no other part edits these files |
| `backend/accountable/config.py` | a `Settings` value read once: sign-in mode (`ACCOUNTABLE_SIGN_IN`, default `supabase`), the database (SQLite path in local mode, `DATABASE_URL` in Supabase mode, `postgresql://` turned into `postgresql+psycopg://`), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, ports (`ACCOUNTABLE_API_PORT` locally, `PORT` in Supabase mode). Supabase mode reads `.env` at the repo root with `python-dotenv` (environment wins) and refuses to start naming any missing setting; local mode never reads them and refuses to start when `RENDER` is set (concern 17) |
| `backend/accountable/db.py` | `make_engine(settings)` for SQLite or Postgres (pool of at most 5, concern 24); the SQLite connect event also replaces `lower()` with `str.lower` (concern 20); new `users` table; `created_by` and `updated_by` on organizations, contacts, deals and activities (`sign-in.md`) |
| `backend/accountable/migrate.py` (new) | `prepare_database(engine) -> bool`: runs Alembic to head from the code, marks a database that has the tables but no migration record as at the first migration first (R77), and returns whether the tables were created |
| `backend/accountable/migrations/` (new) | `env.py`; `0001_initial.py` (the tables as before this change); `0002_people.py` (`users`, `created_by`, `updated_by`, and on Postgres only `ALTER TABLE … ENABLE ROW LEVEL SECURITY` for every table, concern 19) |
| `backend/accountable/seed.py` | uses `prepare_database`; leaves `created_by` and `updated_by` empty (R85); `--reset` runs in local mode on the SQLite file only and refuses in Supabase mode (R5) |
| `backend/accountable/serve.py` | starts Uvicorn with the settings: `127.0.0.1` and `ACCOUNTABLE_API_PORT` in local mode, `0.0.0.0` and `PORT` in Supabase mode |
| `backend/accountable/static.py` (new) | `mount_frontend(app)`: serves `frontend/dist` at `/`, answers paths outside `/api` that aren't files with `index.html`, leaves unknown `/api` paths as 404 JSON |
| `render.yaml` (new) | one web service on the free plan: build installs uv and the backend and builds the frontend, start runs `serve`, health check `/api/health`, the three settings with `sync: false` |
| `package.json` | `dev:api` and `seed` set `ACCOUNTABLE_SIGN_IN=local` with `cross-env`; new `build` (`npm run build -w frontend`) and `start` (Supabase mode `serve`) |
| `backend/tests/test_db.py` | users table and new columns; `lower()` on SQLite matches letters beyond English |
| `backend/tests/test_seed.py` | the seed leaves no author; `--reset` refuses in Supabase mode |
| `backend/tests/test_config.py` (new) | both modes' settings and refusals |
| `backend/tests/test_migrations.py` (new) | empty database and pre-change database end up the same; Postgres SQL rendered offline has row-level security for every table |
| `backend/tests/test_static.py` (new) | serving `index.html`, a file, the fallback, and `/api` 404 |

Needs: nothing. Its tests build their own engines and don't use `conftest.py`.

### Part B: backend API (sign-in, attribution, search)

Owns the app, the token check, every router, the schemas and the shared test fixtures.

| File | Change |
| --- | --- |
| `backend/accountable/main.py` | `create_app(settings)`: engine and `prepare_database` from part A, seed when it created the tables, `mount_frontend` in Supabase mode, health and the session router open, every other router behind the sign-in dependency |
| `backend/accountable/auth.py` (new) | the sign-in dependency: reads `Authorization: Bearer`, checks a Supabase token against the signing keys (fetched once from the JWKS address, again for an unknown key id, asymmetric algorithms only, expiry, `aud`, `iss`, `role`) or a local token (HS256, fixed key, local mode only); saves the person into `users` when their email or name changed (concern 18); 401 "Sign in to continue." otherwise; the three local people and local sign-in |
| `backend/accountable/routers/session.py` (new) | `GET /api/config`, `POST /api/local/sign-in` (404 in Supabase mode), `GET /api/me` |
| `backend/accountable/routers/search.py` (new) | `GET /api/search?q=` (R71–R74): `lower(name)` contains the lowered, escaped text, names starting with it first, then name order, 5 of each |
| `backend/accountable/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py` | set `created_by` on create and `updated_by` on every change, including move, mark done and stage change (R69); return `created_at`, `updated_at`, `created_by_name`, `updated_by_name`; dashboard recent activity carries `created_by_name` (R47) |
| `backend/accountable/queries.py` | the display-name expression (name, else email, else "Sample data") joined onto record and timeline queries |
| `backend/accountable/rules.py` | `apply_stage_change` takes the person and puts it on the stage-change entry |
| `backend/accountable/schemas.py` | the new response fields; search, config, me and local sign-in models; request models keep ignoring unknown fields, so no request can name a person |
| `backend/tests/conftest.py` | the app in local mode on a temporary SQLite file; `client` signed in as Sam Rivera, `alex` signed in as Alex Chen, `anon` with no token; a hook that fails any test taking 1 s or more when `CI` isn't set (concern 23) |
| `backend/tests/test_auth.py`, `test_session.py`, `test_search.py`, `test_attribution.py` (new) | see Proof |
| `backend/tests/test_move.py` | make `test_many_moves_into_the_same_gap_keep_order` (1.05 s today) run under a second, testing the same thing |
| `backend/tests/test_health.py`, `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_activities.py`, `test_dashboard.py`, `test_rules.py` | only what the signed-in fixtures and new fields need |

Needs: part A's `Settings`, `make_engine`, `prepare_database`, `mount_frontend` and the new columns. Until they land it builds against their names as the table above gives them.

### Part C: frontend sign-in, session and API layer

Owns the frontend's dependencies, its build and test config, the app root, the API client, types and hooks, and the sign-in screen.

| File | Change |
| --- | --- |
| `frontend/package.json`, `package-lock.json` | add `@supabase/supabase-js` (concern 26) |
| `frontend/vite.config.ts` | `testTimeout` 1000 ms when `CI` isn't set, the current 15 s on CI (concern 23) |
| `frontend/src/auth/config.ts` (new) | loads `GET /api/config` |
| `frontend/src/auth/supabase.ts` (new) | sign in, sign out and the current token with supabase-js, created only in Supabase mode |
| `frontend/src/auth/local.ts` (new) | sign in through `POST /api/local/sign-in`, token in localStorage `accountable-session` |
| `frontend/src/auth/session.tsx` (new) | `SessionProvider` and `useSession()` (`status`, `signIn`, `signOut`, `ended` for "Your session ended."); sign out clears the query cache (R67) |
| `frontend/src/pages/SignIn.tsx` (new) | the sign-in screen (R63, R64, R70) |
| `frontend/src/styles/sign-in.css` (new) | the sign-in screen's styles, using the tokens in `global.css` only |
| `frontend/src/App.tsx` | wraps the router in `SessionProvider`; signed out, every route renders `SignIn` and keeps the address (R63); `refetchOnWindowFocus: true` (R84) |
| `frontend/src/api/client.ts` | adds `Authorization: Bearer`; a 401 ends the session (R66) |
| `frontend/src/api/types.ts` | `created_at`, `updated_at`, `created_by_name`, `updated_by_name` on records and activities; `SearchResults`, `Me`, `AppConfig` |
| `frontend/src/api/hooks.ts` | `useMe()`, `useSearch(q)` |
| `frontend/src/test/render.tsx` | renders inside a signed-in session by default; `fakeApi` answers `/config` and `/me` unless a test overrides them |
| `frontend/src/auth/*.test.ts(x)`, `frontend/src/pages/SignIn.test.tsx`, `frontend/src/api/client.test.ts`, `frontend/src/api/hooks.test.tsx` | see Proof |

Needs: nothing.

### Part D: frontend shell, search box, user menu and theme

Owns the top bar, the theme, the tokens and the shared styles.

| File | Change |
| --- | --- |
| `frontend/src/components/AppShell.tsx` | top bar: wordmark, tabs, `SearchBox`, the page's action, `UserMenu`; the mode toggle goes |
| `frontend/src/components/SearchBox.tsx` (new) | `cmdk` list in a Radix Popover (R71–R74), 150 ms after the last key, `/` focuses it |
| `frontend/src/components/UserMenu.tsx` (new) | Radix Dropdown Menu (R75): initials button, name and email, Theme radio group, Sign out (calls `useSession().signOut`) |
| `frontend/src/lib/initials.ts` (new) | initials from a display name or an email (`sign-in.md`) |
| `frontend/src/lib/theme.ts` | choice `light`, `dark` or `system`; `system` follows `prefers-color-scheme` and its changes; `useMode()` gives the choice, the resolved mode and `setChoice` |
| `frontend/index.html` | the inline script handles `system` before the first paint |
| `frontend/src/styles/global.css` | search box, dropdown and user menu styles; any new token in both modes |
| `frontend/src/components/AppShell.test.tsx`, `SearchBox.test.tsx`, `UserMenu.test.tsx`, `frontend/src/lib/initials.test.ts`, `theme.test.ts`, `contrast.test.ts` | see Proof |

Needs: part C's `useSession`, `useMe`, `useSearch` and types.

### Part E: frontend attribution ("who added it") and the pages' test speed

Owns the record pages, the dashboard page, the timeline, and every frontend test file that no other part names, including the slow ones.

| File | Change |
| --- | --- |
| every `*.test.tsx` under `frontend/src/pages/` and `frontend/src/components/` that parts C and D don't name (today's slowest: `ContactPage`, `Dashboard`, `Pipeline`, `Deals`, `OrganizationPage`, `Editors`) | bring each test under a second without testing less: smaller fake data, fewer full renders per test, `userEvent` with no delay; re-measure first (11 tests take 1.2–1.5 s today) |
| `frontend/src/components/Attribution.tsx` (new) | "Added by … on … · Last changed by … on …", last part left out when unchanged (R80) |
| `frontend/src/styles/attribution.css` (new) | its styles and the timeline byline, tokens only |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | show `Attribution` under the details |
| `frontend/src/components/Timeline.tsx` | "Call · Sam Rivera · 3 Dec 2026, 14:30" (R81) |
| `frontend/src/pages/Dashboard.tsx` | recent activity names who added each entry (R47) |
| `frontend/src/components/Attribution.test.tsx` (new), `Timeline.test.tsx`, `frontend/src/pages/OrganizationPage.test.tsx`, `DealPage.test.tsx` | see Proof |

Needs: part C's types, and part C's `render.tsx` for the signed-in session.

### Part F: end-to-end tests, ui-check and docs

| File | Change |
| --- | --- |
| `playwright.config.ts` | `ACCOUNTABLE_SIGN_IN=local` for both servers; a setup project that signs in once; journeys use its saved session from a file in the temporary folder |
| `e2e/auth.setup.ts` (new) | signs in as Sam Rivera through the sign-in screen and saves the session |
| `e2e/fixtures.ts`, `e2e/helpers.ts` | `resetData` in local mode; `signIn(page, who)` and `signedOut` helpers |
| `e2e/sign-in.spec.ts`, `e2e/attribution.spec.ts`, `e2e/search.spec.ts` (new); `e2e/theme.spec.ts`, `e2e/smoke.spec.ts` | see Proof |
| `.claude/agents/ui-check.md` | sign in as `sam@accountable.example` / `accountable` first; check the sign-in screen, search and user menu |
| `.env.example` (new) | the three setting names with empty values (if the `.env` hook refuses it, the person creates it) |
| `docs/STATUS.md` | how to run in each mode, `.env`, `npm run build` and `npm start`, Render; log entry |
| `docs/spec.md`, `docs/specs/*.md` | brought in line with anything the build does differently, and the repo layout (new files, `sign-in.css` and `attribution.css`) |

Needs: the other parts, phase by phase.

## Order of work

Three phases, each ending with `npm run check` passing and a commit. Within a phase the parts can run side by side; the order inside each part is listed.

### Phase 1: sign-in and the database

1. **Before anything (part A):** copy `data/accountable.db` to `data/accountable.pre-multi-user.db`, so the first migration of the local file can be undone.
2. **Speed first:** part E re-measures the frontend unit tests and brings every one under a second (parts C and D fix any in their own files); part B does the same for `test_move.py`. Then part C sets the limit in `vite.config.ts` and part B in `conftest.py`, so the rest of the work is held to them.
3. **Part A:** dependencies; `Settings`; engine for both databases and the SQLite `lower()`; tables and columns; migrations and `prepare_database`, tested on an empty file, a pre-change file and offline Postgres SQL; seed; `serve`; npm scripts.
4. **Part B:** `auth.py` and `conftest.py` with the signed-in clients; every router behind the dependency, with a test that walks every route; `session.py`; `created_by` and `updated_by` in every router and in `apply_stage_change`; display names in responses.
5. **Part C:** API client with the token and 401 handling; types; `auth/` for both modes; `SessionProvider` and the sign-in screen; `App.tsx`. Sign out exists in `useSession` now; its menu comes in phase 3.
6. **Part E:** `Attribution`, record pages, timeline, dashboard recent activity.
7. **Part F:** Playwright in local mode with the signed-in setup; every existing journey passes signed in; `sign-in.spec.ts` (without sign-out) and `attribution.spec.ts`.
8. **Part A, deploy:** `static.py`, `npm run build`, `npm start`, `render.yaml`. The person fills `.env` with the Supabase settings (Claude can't edit `.env`) and creates two people in Supabase's dashboard, one with a display name and one without. Run `npm start` and go through success criterion 6 by hand, including a check of Supabase's security advisors for tables exposed without row-level security. Then the person creates the Render service from `render.yaml` and enters the settings; check the onrender.com address the same way.

### Phase 2: search

1. **Part B:** `routers/search.py` and `test_search.py`.
2. **Part C:** `useSearch` and the search types (if not already in from phase 1).
3. **Part D:** `SearchBox`, placed in `AppShell` beside the existing toggle; its styles.
4. **Part F:** `search.spec.ts`.
5. Check search on the built app against Supabase (`npm start`) by hand: "émile" finds "Émile", and the same queries give the same results as on SQLite.

### Phase 3: the user menu

1. **Part D:** `initials.ts`; `theme.ts` with System, and the inline script in `index.html`; `UserMenu`; `AppShell` loses the toggle and gains the menu.
2. **Part F:** `theme.spec.ts` through the menu, with System under emulated dark and light device settings; sign-out journey in `sign-in.spec.ts`; `smoke.spec.ts` checks the top bar; `ui-check.md`; `.env.example`; `docs/STATUS.md`; spec brought in line.
3. Run `npm run check`, ui-check in both modes, and the person's walk-through (R57) on `npm run dev` and on `npm start`. Deploy again to Render and repeat criterion 6 there.

## Risks

- **Unit tests already over a second.** Measured today: 11 frontend tests take 1.2–1.5 s (the slowest `ContactPage edits the contact in the side panel`, 1.53 s) and one backend test 1.05 s (`test_many_moves_into_the_same_gap_keep_order`). The current `testTimeout` is 15 s because the machine is slow with the browsers running. They're fixed first (phase 1, step 2). If a test can't get under a second without losing what it proves, stop and ask; don't lower the limit or drop the test.
- **Concerns 17–26 aren't agreed yet.** A different answer to 17 (the sign-in modes), 19 (row-level security) or 23 (the one-second limit only outside CI) changes parts A, B, C and F. Get them agreed before phase 1 starts.
- **Supabase's token signing keys.** The check assumes the project signs tokens with an asymmetric key published at the JWKS address. An older project may still sign with the shared HS256 secret, which the backend can't check with the publishable key. Before part B's Supabase path is relied on, check the project's JWT signing keys in the dashboard (or with the Supabase MCP server's project URL and a test token) and switch it to an asymmetric key if needed.
- **Where the display name lives.** The spec assumes `user_metadata.display_name`. Confirm by creating a person with a display name in the dashboard and decoding their token, before part B's display-name code is final; if it differs, update `sign-in.md` and the code together.
- **Postgres is never tested by `npm run check`.** Tests stay on SQLite (criterion 1), so Postgres differences show only at the manual check: timezone-aware datetimes, booleans, the `lower()` difference that concern 20 covers, check constraints, sequences after the seed, and the row-level security statement. Mitigation: write the migrations and queries with SQLAlchemy types only, render the Postgres SQL offline in `test_migrations.py`, and go through a fixed checklist against Supabase at phase 1 step 8 and phase 2 step 5.
- **Migrating the existing local file.** Marking it as at the first migration assumes its tables match `0001_initial.py` exactly. `test_migrations.py` builds a pre-change file with the old `create_all` and migrates it. The backup from step 1 covers the real file.
- **A route left open.** One forgotten dependency leaves data readable signed out. `test_auth.py` walks `app.routes` and expects 401 from every route but health and config, so a new route is covered without anyone adding it to a list.
- **Local sign-in reaching the deployed app.** Covered by concern 17's refusals, tested in `test_config.py` and `test_auth.py`; Render's `RENDER` variable is the guard, so its absence on Render would matter. Check it at the first deploy.
- **supabase-js never runs in the end-to-end tests.** They use local mode, so the browser's Supabase path is covered only by unit tests with supabase-js faked, and by hand at criterion 6. Watch the console there for supabase-js warnings (R55).
- **Render.** The free plan sleeps (concern 24). The build needs Node and Python in one service; if Render's Python runtime can't run `npm`, use its Docker runtime with a small Dockerfile instead (a new file in part A). `DATABASE_URL` must be the session pooler string (port 5432), not the direct address or the transaction pooler.
- **Supabase's free plan pauses a project after a week with no activity.** The deployed app then fails until it's resumed in the dashboard. Note it in `docs/STATUS.md`.
- **Parallel parts drifting apart.** The API shapes in the spec are the contract. If a part needs a different shape, it changes the spec first (through part F's owner) and tells the others, rather than changing it in code alone.
- **Styles outside `global.css`.** `sign-in.css` and `attribution.css` keep parts C and E out of part D's file. They use tokens only, so the rule that colors live in `global.css` holds; the spec's repo layout is updated to name them.

## Proof

Each item names the success criterion or requirement it proves.

### Backend unit tests (pytest)

- `test_config.py`: Supabase mode refuses to start without each setting and names it; `.env` is read and the environment wins; local mode ignores the Supabase settings and refuses when `RENDER` is set; `postgresql://` becomes the psycopg URL (concern 17, R78, criterion 1).
- `test_migrations.py`: migrating an empty SQLite file creates every table and reports it as new; a pre-change file built with the old `create_all` keeps its records and gains the new columns, and is not reseeded; the offline Postgres SQL switches on row-level security for every table (R77, R79).
- `test_db.py`: `users` and the new columns; on SQLite `lower('ÉMILE')` is `'émile'`.
- `test_seed.py`: sample records have no author; `--reset` refuses in Supabase mode; the existing spread checks still pass.
- `test_static.py`: `/` and `/deals/3` return `index.html`, an asset returns itself, `/api/nothing` returns 404 JSON (R76).
- `test_auth.py`: every route but health and config returns 401 with "Sign in to continue." for no token, a malformed token, an expired token, the wrong `aud`, the wrong `iss`, `role` other than `authenticated`, and, in Supabase mode, a local HS256 token. Tokens are signed with a key pair made in the test and checked against a signing-key list served from memory, never fetched from Supabase; an unknown key id fetches the list again once. The person is saved to `users` and updated when their name changes (R65, concerns 17 and 18, criteria 1 and 2).
- `test_session.py`: config in each mode; local sign-in for each local person, wrong password 401, 404 in Supabase mode; `/api/me` (R70).
- `test_attribution.py`: creating, editing, moving, marking done and changing stage set `created_by` and `updated_by` to the token's person, as Sam and then as Alex; a `created_by` in a request body is ignored; display names are the name, the email for `jo@accountable.example`, and "Sample data" for seeded rows (R69, R81, R85, criterion 3).
- `test_search.py`: finds an organization, a contact and a deal by part of a name in another case; "émile" finds "Émile"; `%` and `_` match only themselves; names that start with the text come first; at most 5 of each; empty `q` gives empty lists; signed out gives 401 (R71–R74, concern 20, criterion 4).
- `conftest.py` hook: a test over one second fails when `CI` isn't set (R82).
- The existing tests pass signed in, unchanged in what they check.

### Frontend unit tests (Vitest)

- `auth/session.test.tsx`: signed out shows `SignIn` at the asked-for address; signing in shows the page; a 401 from any call ends the session with "Your session ended. Sign in again." and keeps the address; sign out clears the query cache (R63, R66, R67, criterion 2).
- `auth/supabase.test.ts` (supabase-js faked) and `auth/local.test.ts`: sign in, token, sign out in each mode; Supabase mode is never touched in local mode.
- `pages/SignIn.test.tsx`: fields, Sign in, the wrong-password message, "No account?" line, the local hint only in local mode (R64, R70).
- `api/client.test.ts`: every request carries the bearer token; a 401 calls the session's end.
- `lib/initials.test.ts`: "Sam Rivera" → "SR", "Jo" → "J", `jo@accountable.example` → "J", `sam.rivera@…` → "SR".
- `lib/theme.test.ts`: default Light; Light, Dark and System stored and read; System follows a faked `matchMedia` and its change event; unreadable storage falls back to Light; the inline script gives the same answer for each stored value (R60, criterion 5).
- `components/UserMenu.test.tsx`: initials and accessible name; name and email; the current theme ticked; choosing one sets it; Sign out signs out (R75, R67).
- `components/SearchBox.test.tsx`: groups and their limits, details per type, Up, Down and Enter open the right page, Escape closes, `/` focuses, empty-state text, the box clears after opening (R71–R74).
- `components/AppShell.test.tsx`: the top bar order and no mode toggle.
- `components/Attribution.test.tsx`, `Timeline.test.tsx`, `pages/OrganizationPage.test.tsx`, `ContactPage.test.tsx`, `DealPage.test.tsx`, `Dashboard.test.tsx`: "Added by", "Last changed by" and "Sample data" where R80, R81 and R47 say (criterion 3).
- `lib/contrast.test.ts`: any new token pair for the search dropdown and the user menu in both modes (R62).
- Every frontend unit test runs in under a second locally (R82).

### End-to-end tests (Playwright, local mode)

- `sign-in.spec.ts`: signed out, `/deals` shows the sign-in screen; a wrong password says so; signing in as Sam opens `/deals`; a request to `/api/deals` with no token gets 401; signing out from the user menu shows the sign-in screen and Back doesn't show data (R63–R67, criterion 2).
- `attribution.spec.ts`: Sam adds an organization and it shows "Added by Sam Rivera"; Alex, in a second browser context, edits it and it shows "Last changed by Alex Chen"; an activity Sam logs on a deal shows "Sam Rivera" on the deal and the contact; a sample record shows "Sample data"; a deal Alex drags shows Alex as having moved it on its timeline (R69, R80, R81, criterion 3).
- `search.spec.ts`: typing part of an organization's, a contact's and a deal's name in another case finds each; the keyboard opens one; "zzzz" shows "Nothing matches" (R71–R74, criterion 4).
- `theme.spec.ts`: Dark from the menu applies on another section and after a reload; Light likewise; System with the device emulated dark then light follows it, live and after a reload (R60, R75, criterion 5).
- `smoke.spec.ts`: the top bar has the tabs, search box and user menu.
- Every existing journey passes signed in, and every test still fails on a console error (R55, criterion 2).

### By hand

- `npm run check` passes with no Supabase settings in `.env`, then again with them, with the network off for the second run (criterion 1, R83).
- `npm start` against Supabase: sign in as both people, add and edit each record type, see the names, search including "émile", switch themes, sign out; Supabase's security advisors show no Accountable table open to the Data API (criterion 6, R79).
- The same on the onrender.com address after the Render deploy (R76).
- ui-check in light and dark mode on `npm run dev`, and the person's walk-through (R57).
