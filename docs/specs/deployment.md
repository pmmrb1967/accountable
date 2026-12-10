# Spec: Deployment and the database

Where the shared Accountable runs: Postgres on Supabase, one web service on Render, the settings, the migrations, and running the built app on this computer the way Render does. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

19. **Supabase's Data API can reach the tables.** The browser holds the publishable key, and Supabase serves every table in the `public` schema over its Data API to anyone with that key, unless row-level security stops it. *Answer:* the migrations switch on row-level security for every Accountable table on Postgres and add no policies, so the Data API can neither read nor write them. The backend connects as the database owner, which row-level security doesn't apply to. This is the one place the code holds a raw SQL statement (`ALTER TABLE … ENABLE ROW LEVEL SECURITY`), in the migrations, because SQLAlchemy Core has no expression for it. (Migrations)
24. **Render's free plan and the database connection.** A free Render service goes to sleep after 15 minutes with no visits, and Supabase's direct database address is IPv6 only, which Render can't reach. *Answer:* the first visit after a quiet spell waits about a minute while the service wakes; that's accepted. `DATABASE_URL` is Supabase's session pooler connection string, which works over IPv4, and the backend keeps at most 5 connections open, within the free plan's limits. (Render)

## Requirements

- **R76** The shared Accountable runs as one web service on Render's free plan and answers at its onrender.com address. FastAPI serves the built frontend and the API from the same address.
- **R77** On every start, the backend brings the database up to date with its migrations before it answers. When the migrations created the tables in an empty database, it fills them with the sample data (R5). The same migrations bring a local SQLite file from before this change up to date in place, keeping its records.
- **R78** `npm run build` then `npm start` runs the built app on this computer the way Render runs it: one server on one port, signing in against Supabase and keeping the data there, with the settings read from `.env`. Without all three settings it doesn't start, and says which are missing.
- **R79** Supabase's Data API can't read or write Accountable's tables (concern 19).

## Design

### Settings

| Setting | Holds |
| --- | --- |
| `DATABASE_URL` | the Supabase Postgres session pooler connection string; `postgresql://` is accepted and used with the psycopg driver |
| `SUPABASE_URL` | the project's address, `https://<project>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | the project's publishable key, the only key the browser sees |
| `PORT` | the port to answer on; Render sets it, and `npm start` uses 8000 when it's missing |

In Supabase mode the backend reads `.env` at the repo root when there is one; a setting already in the environment wins. On Render the three settings are entered in Render's dashboard. Local mode doesn't read them (concern 17).

### Migrations

Alembic, in `backend/accountable/migrations/`, run from the code at startup (no separate command). The first migration creates the tables as they were before this change; the next adds `users`, `created_by` and `updated_by`, and on Postgres switches on row-level security (concern 19). A database with the tables but no migration record (a local file from before this change) is marked as at the first migration, then brought up to date.

### Serving

In Supabase mode the backend serves `frontend/dist` at `/`, and answers any path outside `/api` that isn't a file with `index.html`, so the frontend's routes work on a refresh. Unknown `/api` paths return 404 JSON. It listens on `0.0.0.0` at `PORT`.

### Supabase

Before the app is shared, the Supabase project has "Allow new users to sign up" turned off, under Authentication > Sign In / Providers, with Email left on. The backend can't tell a person added in the dashboard from one who signed up through Supabase's API with the publishable key, so this setting is what keeps Accountable to the people added (R68). People are added in Authentication > Users.

### Render

`render.yaml` at the repo root describes one web service on the free plan, in Render's `frankfurt` region, the nearest to the Supabase project (West EU, Ireland) since every request talks to the database: its build installs the backend and builds the frontend, its start command runs the server, its health check is `/api/health`, and it declares `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with `sync: false`, so Render asks for their values and the file holds none.

Supabase starts with the sample data, seeded on the first start (R77). Moving data from a local SQLite file to Supabase isn't offered.
