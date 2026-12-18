import { describe, expect, it, vi } from "vitest";
import { fail, fakeApi } from "../test/render";
import { todayISO } from "../lib/dates";
import { connectSession } from "../auth/connection";
import { api, ApiError, apiStream } from "./client";

describe("api", () => {
  it("returns the JSON the backend answers", async () => {
    fakeApi({ "GET /deals": [{ id: 1, name: "Big deal" }] });
    await expect(api("GET", "/deals")).resolves.toEqual([
      { id: 1, name: "Big deal" },
    ]);
  });

  it("tells the backend the browser's local date", async () => {
    fakeApi({
      "GET /dashboard": (_body: unknown, url: URL) => ({
        today: url.searchParams.get("today"),
      }),
      "GET /contacts": (_body: unknown, url: URL) => ({
        status: url.searchParams.get("status"),
        today: url.searchParams.get("today"),
      }),
    });
    await expect(api("GET", "/dashboard")).resolves.toEqual({
      today: todayISO(),
    });
    await expect(api("GET", "/contacts?status=lead")).resolves.toEqual({
      status: "lead",
      today: todayISO(),
    });
  });

  it("sends a body as JSON", async () => {
    const { calls } = fakeApi({
      "POST /organizations": (body: unknown) => ({
        id: 7,
        ...(body as object),
      }),
    });
    const saved = await api("POST", "/organizations", { name: "Acme" });
    expect(saved).toEqual({ id: 7, name: "Acme" });
    expect(calls).toEqual([
      { method: "POST", path: "/organizations", body: { name: "Acme" } },
    ]);
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
  });

  it("returns nothing for an empty reply", async () => {
    fakeApi({ "DELETE /deals/1": undefined });
    await expect(api("DELETE", "/deals/1")).resolves.toBeUndefined();
  });

  it("throws the backend's message and status on an error", async () => {
    fakeApi({ "GET /deals/9": fail(404, "Deal not found") });
    const error = await api("GET", "/deals/9").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: "Deal not found", status: 404 });
  });

  it("names the fields of validation errors", async () => {
    stubFetch(422, {
      detail: [
        { loc: ["body", "name"], msg: "Field required" },
        { loc: ["body"], msg: "Value is not valid" },
        {},
      ],
    });
    await expect(api("POST", "/deals", {})).rejects.toThrow(
      "name: Field required; Value is not valid; ",
    );
  });

  it("sends the signed-in person's token (R65)", async () => {
    connectSession(
      async () => "jwt-7",
      () => {},
    );
    fakeApi({ "GET /deals": [] });
    await api("GET", "/deals");
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.headers).toEqual({ Authorization: "Bearer jwt-7" });
    connectSession(
      async () => null,
      () => {},
    );
  });

  it("ends the session when the backend refuses the token (R66)", async () => {
    const refused = vi.fn();
    connectSession(async () => "stale", refused);
    fakeApi({ "GET /deals": fail(401, "Sign in to continue.") });
    await expect(api("GET", "/deals")).rejects.toMatchObject({ status: 401 });
    expect(refused).toHaveBeenCalledOnce();
    connectSession(
      async () => null,
      () => {},
    );
  });

  it("leaves the session alone on other errors", async () => {
    const refused = vi.fn();
    connectSession(async () => "jwt", refused);
    fakeApi({ "GET /deals/9": fail(404, "Deal not found") });
    await api("GET", "/deals/9").catch(() => {});
    expect(refused).not.toHaveBeenCalled();
    connectSession(
      async () => null,
      () => {},
    );
  });

  it("falls back to a general message when the error has no detail", async () => {
    stubFetch(500, "<html>Internal error</html>", "text/html");
    await expect(api("GET", "/deals")).rejects.toMatchObject({
      message: "Something went wrong",
      status: 500,
    });
  });
});

function stubFetch(status: number, data: unknown, type = "application/json") {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(text, { status, headers: { "Content-Type": type } }),
    ),
  );
}

describe("apiStream", () => {
  function streamOf(...chunks: string[]) {
    const encoder = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    });
  }

  function stubStream(status: number, ...chunks: string[]) {
    const fetchMock = vi.fn(
      async () =>
        new Response(streamOf(...chunks), {
          status,
          headers: { "Content-Type": "application/x-ndjson" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("sends the token, the date and the body", async () => {
    connectSession(
      async () => "jwt-7",
      () => {},
    );
    const fetchMock = stubStream(200, "");
    await apiStream("/copilot", { messages: [] }, () => {});
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(`/api/copilot?today=${todayISO()}`);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer jwt-7",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({ messages: [] });
    connectSession(
      async () => null,
      () => {},
    );
  });

  it("calls back once per line, even when a line comes in two pieces", async () => {
    stubStream(
      200,
      '{"type":"lookup","label":"Looking up deals"}\n{"type":"ans',
      'wer","text":"Two"}\n',
      '\n{"type":"done","messages":[]}',
    );
    const events: unknown[] = [];
    await apiStream("/copilot", {}, (e) => events.push(e));
    expect(events).toEqual([
      { type: "lookup", label: "Looking up deals" },
      { type: "answer", text: "Two" },
      { type: "done", messages: [] },
    ]);
  });

  it("throws the backend's detail and status when it refuses", async () => {
    stubFetch(503, { detail: "no_key" });
    await expect(apiStream("/copilot", {}, () => {})).rejects.toMatchObject({
      message: "no_key",
      status: 503,
    });
  });

  it("ends the session on a 401 (R66)", async () => {
    const refused = vi.fn();
    connectSession(async () => "stale", refused);
    stubFetch(401, { detail: "Sign in to continue." });
    await expect(apiStream("/copilot", {}, () => {})).rejects.toMatchObject({
      status: 401,
    });
    expect(refused).toHaveBeenCalledOnce();
    connectSession(
      async () => null,
      () => {},
    );
  });
});
