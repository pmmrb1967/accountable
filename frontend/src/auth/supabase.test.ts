import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { supabaseAuth, wrap } from "./supabase";
import { CANT_SIGN_IN, SignInError, WRONG_PASSWORD } from "./types";

type Listener = (event: string) => void;

/** Stands in for supabase-js's client: only the auth calls the app makes. */
function fakeSupabase(
  signInResult: { error: { code?: string; status?: number } | null } = {
    error: null,
  },
) {
  const listeners: Listener[] = [];
  let session: { access_token: string } | null = null;
  const auth = {
    signInWithPassword: vi.fn(async () => {
      if (!signInResult.error) session = { access_token: "jwt-1" };
      return signInResult;
    }),
    getSession: vi.fn(async () => ({ data: { session } })),
    signOut: vi.fn(async () => {
      session = null;
      listeners.forEach((l) => l("SIGNED_OUT"));
      return { error: null };
    }),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.push(listener);
    }),
  };
  return {
    client: { auth } as unknown as SupabaseClient,
    auth,
    emit: (event: string) => listeners.forEach((l) => l(event)),
  };
}

describe("supabaseAuth", () => {
  it("creates its client with only the project's address and publishable key", async () => {
    const fake = fakeSupabase();
    const create = vi.fn(() => fake.client);
    await supabaseAuth("https://p.supabase.co", "sb_publishable_x", create);
    expect(create).toHaveBeenCalledWith(
      "https://p.supabase.co",
      "sb_publishable_x",
    );
  });

  it("signs in with an email and password, and gives the access token", async () => {
    const fake = fakeSupabase();
    const auth = wrap(fake.client);
    expect(await auth.token()).toBeNull();
    await auth.signIn("paula@example.com", "secret");
    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "paula@example.com",
      password: "secret",
    });
    expect(await auth.token()).toBe("jwt-1");
  });

  it("says when the email and password don't match", async () => {
    const auth = wrap(
      fakeSupabase({ error: { code: "invalid_credentials", status: 400 } })
        .client,
    );
    const error = await auth.signIn("a@b", "c").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SignInError);
    expect(error).toHaveProperty("message", WRONG_PASSWORD);
  });

  it("says to try again on any other failure", async () => {
    const auth = wrap(fakeSupabase({ error: { status: 500 } }).client);
    await expect(auth.signIn("a@b", "c")).rejects.toThrow(CANT_SIGN_IN);
    const fake = fakeSupabase();
    fake.auth.signInWithPassword.mockRejectedValueOnce(new Error("offline"));
    await expect(wrap(fake.client).signIn("a@b", "c")).rejects.toThrow(
      CANT_SIGN_IN,
    );
  });

  it("signs out of this browser only", async () => {
    const fake = fakeSupabase();
    await wrap(fake.client).signOut();
    expect(fake.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("tells the session when Supabase ends it", () => {
    const fake = fakeSupabase();
    const ended = vi.fn();
    wrap(fake.client).onSignedOut(ended);
    fake.emit("TOKEN_REFRESHED");
    expect(ended).not.toHaveBeenCalled();
    fake.emit("SIGNED_OUT");
    expect(ended).toHaveBeenCalledOnce();
  });
});
