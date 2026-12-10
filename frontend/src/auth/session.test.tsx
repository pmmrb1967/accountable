import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { SessionGate } from "../App";
import { fakeApi } from "../test/render";
import { ThemeProvider } from "../lib/theme";
import { SessionProvider, useSession } from "./session";
import type { AppConfig, AuthClient } from "./types";

function fakeClient(token: string | null = null) {
  let current = token;
  let signedOut: () => void = () => {};
  const client: AuthClient & { endByItself: () => void } = {
    signIn: vi.fn(async () => {
      current = "token-1";
    }),
    token: vi.fn(async () => current),
    signOut: vi.fn(async () => {
      current = null;
    }),
    onSignedOut: (callback) => {
      signedOut = callback;
    },
    endByItself: () => {
      current = null;
      signedOut();
    },
  };
  return client;
}

function Status() {
  const { status, ended, mode, signIn, signOut } = useSession();
  return (
    <div>
      <p>
        {status} {mode} {ended ? "ended" : ""}
      </p>
      <button onClick={() => void signIn("sam@x", "pw")}>in</button>
      <button onClick={() => void signOut()}>out</button>
    </div>
  );
}

function renderSession(
  client: AuthClient,
  config: AppConfig = { sign_in: "local" },
  child = <Status />,
) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["deals"], ["cached"]);
  render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider
          load={async () => config}
          makeClient={async () => client}
        >
          {child}
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return queryClient;
}

describe("SessionProvider", () => {
  it("starts signed out without a token, and signs in", async () => {
    const client = fakeClient();
    renderSession(client);
    expect(await screen.findByText(/signed-out local/)).toBeInTheDocument();
    act(() => screen.getByText("in").click());
    expect(await screen.findByText(/signed-in/)).toBeInTheDocument();
    expect(client.signIn).toHaveBeenCalledWith("sam@x", "pw");
  });

  it("starts signed in with a kept token", async () => {
    renderSession(fakeClient("kept"), {
      sign_in: "supabase",
      supabase_url: "https://p.supabase.co",
      supabase_publishable_key: "pk",
    });
    expect(await screen.findByText(/signed-in supabase/)).toBeInTheDocument();
  });

  it("signs out on purpose: cache cleared, and no 'session ended' (R67)", async () => {
    const client = fakeClient("kept");
    const cache = renderSession(client);
    await screen.findByText(/signed-in/);
    act(() => screen.getByText("out").click());
    expect(await screen.findByText(/signed-out/)).not.toHaveTextContent(
      "ended",
    );
    expect(client.signOut).toHaveBeenCalled();
    expect(cache.getQueryData(["deals"])).toBeUndefined();
  });

  it("ends the session when the backend refuses the token (R66)", async () => {
    const client = fakeClient("stale");
    const cache = renderSession(client);
    await screen.findByText(/signed-in/);
    fakeApi({});
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Sign in to continue." }), {
        status: 401,
      }),
    );
    await act(async () => {
      await api("GET", "/deals").catch(() => {});
    });
    expect(await screen.findByText(/signed-out local ended/)).toBeVisible();
    expect(client.signOut).toHaveBeenCalled();
    expect(cache.getQueryData(["deals"])).toBeUndefined();
  });

  it("ends the session when a renewal fails by itself", async () => {
    const client = fakeClient("kept");
    renderSession(client);
    await screen.findByText(/signed-in/);
    act(() => client.endByItself());
    expect(await screen.findByText(/signed-out local ended/)).toBeVisible();
  });

  it("says so when the server can't be reached", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SessionProvider
          load={async () => {
            throw new Error("offline");
          }}
        >
          <SessionGate />
        </SessionProvider>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText(/can't reach its server/),
    ).toBeInTheDocument();
  });

  it("sends the session's token with every API call", async () => {
    renderSession(fakeClient("token-9"));
    await screen.findByText(/signed-in/);
    fakeApi({ "GET /deals": [] });
    await api("GET", "/deals");
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.headers).toMatchObject({ Authorization: "Bearer token-9" });
  });
});

describe("SessionGate", () => {
  it("shows the sign-in screen, keeping the address, until signed in (R63)", async () => {
    window.history.pushState({}, "", "/deals");
    renderSession(fakeClient(), { sign_in: "local" }, <SessionGate />);
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/deals");
    await waitFor(() =>
      expect(screen.queryByRole("navigation")).not.toBeInTheDocument(),
    );
  });
});

describe("useSession", () => {
  it("needs a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Status />)).toThrow(/SessionProvider/);
  });
});
