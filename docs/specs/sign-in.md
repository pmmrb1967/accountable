# Spec: Sign-in and people

Who can use Accountable and how they sign in: the sign-in screen, sessions, the token check on every request, the people the app knows, who added and last changed each record, and the local sign-in used by `npm run dev` and the tests. The user menu that holds Sign out is in `look-and-feel.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

17. **Which sign-in runs where.** The deployed app signs in against Supabase, but `npm run dev`, the tests and ui-check must sign in with no Supabase, no internet and nobody's real password, and the local way in must never reach the deployed app. *Answer:* the backend has two sign-in modes, chosen by `ACCOUNTABLE_SIGN_IN`: `supabase` (the default) and `local`. `npm run dev`, `npm run seed` and every test set `local`; nothing sets it from `.env`. Local mode always uses the SQLite file and ignores `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (from `.env` it reads only the Copilot's two settings, `deployment.md` concern 32), and it refuses to start when `RENDER` is set (Render sets it on every service). Supabase mode refuses to start unless all three settings are present, and names the missing ones. Supabase mode accepts only tokens signed with Supabase's asymmetric keys, so a local token is refused there. (Sign-in, Platform)
18. **Showing other people's names.** The backend holds only the publishable key, so it can't look people up in Supabase. *Answer:* the backend keeps its own `users` table, filled from the token: each request saves the person's id, email and display name when they differ from what's stored. A person appears as their display name, or their email when they have none. A name changed in Supabase's dashboard shows once that person's app renews its token, within the hour. (Data model)
25. **Records with no author.** The sample data was added by nobody, and a local database from before this change has records with no author either. *Answer:* `created_by` and `updated_by` are empty for them, and the app shows "Sample data" in their place, including on records added by hand in a local database before this change. Once someone edits such a record, it shows them as the last to change it. (Sample data)

## Requirements

### Signing in

- **R63** Signed out, every page shows the sign-in screen in place of the app, at the address that was asked for. After signing in, that page opens.
- **R64** The sign-in screen asks for an email and a password, with a Sign in button. A wrong email or password says "That email and password don't match." There's no sign-up, Google sign-in, magic link or password reset; the screen says "No account? Ask whoever runs Accountable to add you."
- **R65** Every API route refuses a request without a valid token with 401 and `{ "detail": "Sign in to continue." }`, except `GET /api/health`, `GET /api/config` and, in local mode, `POST /api/local/sign-in`. The backend takes the person from the token only; nothing in a request can say who the person is: a request body with a field the API doesn't know, such as `created_by`, gets 422.
- **R66** A session lasts until the person signs out and renews itself while the app is open. When the backend refuses the token, the app shows the sign-in screen with "Your session ended. Sign in again." and returns to the same page after.
- **R67** Sign out, in the user menu (R75), ends the session, clears the data the browser holds, the Copilot's conversation included, and shows the sign-in screen.

### People

- **R68** People are added, removed and given passwords in Supabase's dashboard, with an email, a password and optionally a display name. Everyone who can sign in can do everything (R7). The Supabase project must have "Allow new users to sign up" turned off (Authentication > Sign In / Providers): the browser gets the project's address and publishable key, and the backend accepts any token Supabase signs, so with sign-up on, anyone could make themselves an account (`deployment.md`, Supabase). Someone removed or banned in the dashboard keeps access until their current token expires, within the hour.
- **R69** Each organization, contact, deal and activity records who added it and who last changed it, taken from the token (concern 25 for records with no author). Moving a deal on the board, marking a follow-up done and a stage change all count as changes.

### Local sign-in

- **R70** In local mode (concern 17) the same sign-in screen accepts three local people, each with the password `accountable`: Sam Rivera (`sam@accountable.example`), Alex Chen (`alex@accountable.example`) and `jo@accountable.example`, who has no display name. Below the form, the screen says "Local sign-in. Use sam@accountable.example with the password accountable." Local mode never contacts Supabase. `npm run seed` puts the three local people in the `users` table, so a local server that's running while the database is reset can still record who adds things.

## Design

### Tokens

- **Supabase mode:** the browser signs in with `@supabase/supabase-js`, holding only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, which it reads from `GET /api/config`. supabase-js keeps the session in localStorage and renews the token. Every API request carries `Authorization: Bearer <access token>`. The backend checks the token's signature against the project's signing keys (`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, fetched once and kept, fetched again when a token names an unknown key, at most once a minute), with only the asymmetric algorithms Supabase uses, then its expiry, `aud` = `authenticated`, `iss` = `{SUPABASE_URL}/auth/v1` and `role` = `authenticated`. The person is `sub`, `email` and `user_metadata.display_name`. If the backend can't fetch the signing keys, requests get 503 until the next fetch succeeds "Can't check your sign-in right now. Try again in a moment." and the browser keeps its session; only a 401 ends it (R66).
- **Local mode:** `POST /api/local/sign-in` takes `{ email, password }` and returns `{ token }` for a local person, or 401 "That email and password don't match." The token has the same claims, signed HS256 with a fixed key in the code, and lasts 30 days; it carries no security weight, since local mode only runs on the computer's own SQLite file. The browser keeps it in localStorage under `accountable-session`. The route is 404 in Supabase mode.
- A 401 from any route ends the session in the browser (R66).

### Data model

**users**: `id` text primary key (the token's `sub`, a UUID in Supabase mode, `local-sam`, `local-alex` and `local-jo` in local mode), `email` text not null, `name` text nullable (the display name), `created_at`, `updated_at`. Rows are never deleted, so the names on old records stay.

Organizations, contacts, deals and activities each have `created_by` and `updated_by`, text → users, nullable, `ON DELETE SET NULL`. Empty means no author (concern 25).

**Display name:** `name` when set, else `email`; "Sample data" when there's no author. The backend works it out and returns it with each record, as `created_by_name` and `updated_by_name`.

### API

| Method and path | Does |
| --- | --- |
| `GET /api/config` | open to everyone: `{ "sign_in": "supabase", "supabase_url", "supabase_publishable_key" }`, or `{ "sign_in": "local" }` |
| `POST /api/local/sign-in` | local mode only: body `{ email, password }`, returns `{ token }` |
| `GET /api/me` | the signed-in person: `{ id, email, name, display_name }` |

### Frontend

- `frontend/src/auth/`: reads `/api/config`, signs in and out in either mode, and holds the session. Until a session exists, the app renders the sign-in screen in place of every route.
- **Sign-in screen:** the page background with one white panel (black in dark mode, 20px radius, no outline) in the middle, holding the Accountable wordmark, "Sign in" in Instrument Serif at display size, Email and Password fields, a full-width Sea Green Sign in pill with Midnight text, and the messages above in the form message style. It follows the mode, including System (R60), before anyone signs in.
- **Initials** for the user menu come from the display name: the first letter of its first and last words, so "Sam Rivera" is "SR" and "Jo" is "J"; for an email, the first letter of the part before the `@` and of the part after a dot in it, so `jo@accountable.example` is "J" and `sam.rivera@…` is "SR".
