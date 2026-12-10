import { describe, expect, it, vi } from "vitest";
import { fail, fakeApi } from "../test/render";
import { localAuth, SESSION_KEY } from "./local";
import { CANT_SIGN_IN, SignInError, WRONG_PASSWORD } from "./types";

describe("localAuth", () => {
  it("signs in with the backend's local accounts and keeps the token", async () => {
    const { calls } = fakeApi({ "POST /local/sign-in": { token: "t-1" } });
    const auth = localAuth();
    await auth.signIn("sam@accountable.example", "accountable");
    expect(calls[0].body).toEqual({
      email: "sam@accountable.example",
      password: "accountable",
    });
    expect(await auth.token()).toBe("t-1");
    expect(localStorage.getItem(SESSION_KEY)).toBe("t-1");
  });

  it("says when the email and password don't match", async () => {
    fakeApi({ "POST /local/sign-in": fail(401, "nope") });
    const error = await localAuth()
      .signIn("sam@accountable.example", "wrong")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SignInError);
    expect(error).toHaveProperty("message", WRONG_PASSWORD);
  });

  it("says to try again when the server fails or can't be reached", async () => {
    fakeApi({ "POST /local/sign-in": fail(500) });
    await expect(localAuth().signIn("a@b", "c")).rejects.toThrow(CANT_SIGN_IN);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(localAuth().signIn("a@b", "c")).rejects.toThrow(CANT_SIGN_IN);
  });

  it("signs out by forgetting the token", async () => {
    localStorage.setItem(SESSION_KEY, "t-1");
    const auth = localAuth();
    await auth.signOut();
    expect(await auth.token()).toBeNull();
  });

  it("never touches Supabase", async () => {
    fakeApi({ "POST /local/sign-in": { token: "t-1" } });
    await localAuth().signIn("sam@accountable.example", "accountable");
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(urls).toEqual(["/api/local/sign-in"]);
  });
});
