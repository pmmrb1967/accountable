// Local sign-in for `npm run dev` and the tests (spec R70): the backend's own
// accounts, a token kept in localStorage. Never contacts Supabase.
import {
  CANT_SIGN_IN,
  SignInError,
  WRONG_PASSWORD,
  type AuthClient,
} from "./types";

export const SESSION_KEY = "accountable-session";

function read(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function localAuth(): AuthClient {
  return {
    async signIn(email, password) {
      let response: Response;
      try {
        response = await fetch("/api/local/sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new SignInError(CANT_SIGN_IN);
      }
      if (response.status === 401) throw new SignInError(WRONG_PASSWORD);
      if (!response.ok) throw new SignInError(CANT_SIGN_IN);
      const { token } = (await response.json()) as { token: string };
      try {
        localStorage.setItem(SESSION_KEY, token);
      } catch {
        // Blocked storage: the token can't be kept, so signing in can't last.
        throw new SignInError(CANT_SIGN_IN);
      }
    },
    async token() {
      return read();
    },
    async signOut() {
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        // Nothing kept, nothing to remove.
      }
    },
    onSignedOut() {
      // A local session never ends by itself.
    },
  };
}
