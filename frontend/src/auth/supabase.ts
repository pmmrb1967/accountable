// Signing in with Supabase (spec sign-in.md): only the project's address and its
// publishable key reach the browser. supabase-js keeps the session in localStorage
// and renews the token while the app is open (R66).
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CANT_SIGN_IN,
  SignInError,
  WRONG_PASSWORD,
  type AuthClient,
} from "./types";

type Create = (url: string, key: string) => SupabaseClient;

/** Loads supabase-js only in Supabase mode, so local mode never touches it. */
export async function supabaseAuth(
  url: string,
  publishableKey: string,
  create?: Create,
): Promise<AuthClient> {
  if (create) return wrap(create(url, publishableKey));
  const { createClient } = await import("@supabase/supabase-js");
  return wrap(createClient(url, publishableKey));
}

export function wrap(client: SupabaseClient): AuthClient {
  return {
    async signIn(email, password) {
      let result;
      try {
        result = await client.auth.signInWithPassword({ email, password });
      } catch {
        throw new SignInError(CANT_SIGN_IN);
      }
      const { error } = result;
      if (!error) return;
      if (error.code === "invalid_credentials" || error.status === 400)
        throw new SignInError(WRONG_PASSWORD);
      throw new SignInError(CANT_SIGN_IN);
    },
    async token() {
      const { data } = await client.auth.getSession();
      return data.session?.access_token ?? null;
    },
    async signOut() {
      // This browser only: signing out here doesn't end the person's other sessions.
      await client.auth.signOut({ scope: "local" });
    },
    onSignedOut(callback) {
      client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") callback();
      });
    },
  };
}
