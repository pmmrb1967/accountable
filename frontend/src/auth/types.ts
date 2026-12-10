// How the browser signs in, in either mode (spec sign-in.md).

export type SignInMode = "local" | "supabase";

export type AppConfig =
  | { sign_in: "local" }
  | {
      sign_in: "supabase";
      supabase_url: string;
      supabase_publishable_key: string;
    };

/** One way of signing in: the local accounts or Supabase. */
export interface AuthClient {
  /** Signs in, or throws a SignInError with the message to show. */
  signIn(email: string, password: string): Promise<void>;
  /** The access token to send, or null when signed out. */
  token(): Promise<string | null>;
  signOut(): Promise<void>;
  /** Calls back when the session ends by itself (a renewal that failed). */
  onSignedOut(callback: () => void): void;
}

export const WRONG_PASSWORD = "That email and password don't match.";
export const CANT_SIGN_IN = "Couldn't sign in. Try again in a moment.";

export class SignInError extends Error {}
