import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { vi } from "vitest";
import { ThemeProvider } from "../lib/theme";

type Reply = unknown | ((body: unknown, url: URL) => unknown);

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

/**
 * Replaces fetch with a fake backend. Routes are "METHOD /path" (without /api
 * or the query string); a reply is a JSON value, or a function of the request
 * body. An unknown route answers 404, and a reply of `fail(status)` an error.
 */
export function fakeApi(routes: Record<string, Reply>) {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://localhost");
      const method = init?.method ?? "GET";
      const path = url.pathname.replace(/^\/api/, "");
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body });
      const key = `${method} ${path}`;
      if (!(key in routes)) return jsonResponse({ detail: "Not found" }, 404);
      const route = routes[key];
      const reply = typeof route === "function" ? route(body, url) : route;
      if (reply instanceof Failure)
        return jsonResponse({ detail: reply.detail }, reply.status);
      return reply === undefined
        ? new Response(null, { status: 204 })
        : jsonResponse(reply, 200);
    }),
  );
  return { calls };
}

class Failure {
  constructor(
    public status: number,
    public detail: string,
  ) {}
}

export function fail(status = 500, detail = "Server error") {
  return new Failure(status, detail);
}

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Renders a page as the app does, at `path`, matched against `route`. */
export function renderPage(
  page: ReactElement,
  { path = "/", route = path }: { path?: string; route?: string } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={page} />
            <Route path="*" element={<p>Elsewhere</p>} />
          </Routes>
        </MemoryRouter>
        <Toaster />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}
