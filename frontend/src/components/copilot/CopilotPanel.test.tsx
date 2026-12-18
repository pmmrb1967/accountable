import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import type { CopilotEvent } from "../../api/types";
import { SessionGate } from "../../App";
import { SessionContext, type Session } from "../../auth/session";
import { ThemeProvider } from "../../lib/theme";
import { fail, fakeApi, fakeSession, stream } from "../../test/render";
import { AppShell } from "../AppShell";
import { CopilotProvider } from "./CopilotContext";
import { ERROR_MESSAGES } from "./CopilotPanel";

const READY = { ready: true, model: "openrouter/free" };

function renderApp(path = "/") {
  return render(
    <ThemeProvider>
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <SessionContext.Provider value={fakeSession()}>
          <CopilotProvider>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="/" element={<h1>Dashboard page</h1>} />
                  <Route path="/deals" element={<h1>Deals page</h1>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </CopilotProvider>
        </SessionContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

const copilotButton = () => screen.getByRole("button", { name: "Copilot" });
const panel = () => screen.getByRole("complementary", { name: "Copilot" });
const box = () => screen.getByRole("textbox", { name: "Ask the Copilot" });

async function openPanel(user: ReturnType<typeof userEvent.setup>) {
  await user.click(copilotButton());
  await waitFor(() => expect(box()).toBeEnabled());
}

function answering(...events: CopilotEvent[]) {
  return fakeApi({
    "GET /copilot": READY,
    "POST /copilot": stream(...events),
  });
}

describe("the Copilot panel", () => {
  it("opens and closes from the button, the close button and Escape (R86)", async () => {
    const user = userEvent.setup({ delay: null });
    answering();
    renderApp();
    expect(copilotButton()).toHaveAttribute("aria-expanded", "false");
    await openPanel(user);
    expect(copilotButton()).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: "Close Copilot" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Dashboard page" }),
    ).toBeVisible();

    await openPanel(user);
    await user.type(box(), "{Escape}");
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    await user.click(copilotButton());
    await user.click(copilotButton());
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("keeps the conversation when closed and when moving to another page (R86)", async () => {
    const user = userEvent.setup({ delay: null });
    answering(
      { type: "answer", text: "Two deals." },
      { type: "done", messages: [] },
    );
    renderApp();
    await openPanel(user);
    await user.type(box(), "Which deals?{Enter}");
    expect(await screen.findByText("Two deals.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close Copilot" }));
    await user.click(copilotButton());
    expect(screen.getByText("Which deals?")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Deals" }));
    expect(screen.getByRole("heading", { name: "Deals page" })).toBeVisible();
    expect(within(panel()).getByText("Two deals.")).toBeInTheDocument();
  });

  it("starts with three examples that fill the box", async () => {
    const user = userEvent.setup({ delay: null });
    answering();
    renderApp();
    await openPanel(user);
    expect(panel()).toHaveTextContent("Nothing changes until you confirm it.");
    const examples = within(panel())
      .getAllByRole("button")
      .filter((b) => b.classList.contains("copilot-example"));
    expect(examples.map((b) => b.textContent)).toEqual([
      "Which deals close this month?",
      "What follow-ups are overdue?",
      "Log a call with Ada Acmeson",
    ]);
    await user.click(examples[1]);
    expect(box()).toHaveValue("What follow-ups are overdue?");
  });

  it("sends with Enter, makes a new line with Shift+Enter, and is off while working", async () => {
    const user = userEvent.setup({ delay: null });
    let finish: (value: unknown) => void = () => {};
    const { calls } = fakeApi({
      "GET /copilot": READY,
      "POST /copilot": new Promise((resolve) => {
        finish = resolve;
      }),
    });
    renderApp();
    await openPanel(user);
    await user.type(box(), "Line one{Shift>}{Enter}{/Shift}line two");
    expect(box()).toHaveValue("Line one\nline two");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(box()).toBeDisabled());
    expect(box()).toHaveValue("");
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      messages: [{ role: "user", content: "Line one\nline two" }],
    });
    finish(
      stream({ type: "answer", text: "Ok." }, { type: "done", messages: [] }),
    );
    await waitFor(() => expect(box()).toBeEnabled());
  });

  it("shows each lookup, with a spinner on the last while working (R94)", async () => {
    const user = userEvent.setup({ delay: null });
    let finish: (value: unknown) => void = () => {};
    let lookups: (value: unknown) => void = () => {};
    const looked = new Promise((resolve) => (lookups = resolve));
    fakeApi({
      "GET /copilot": READY,
      "POST /copilot": () => {
        lookups(null);
        return new Promise((resolve) => (finish = resolve));
      },
    });
    renderApp();
    await openPanel(user);
    await user.type(box(), "Acme?{Enter}");
    await looked;
    expect(await screen.findByLabelText("Working")).toBeInTheDocument();
    finish(
      stream(
        { type: "lookup", label: "Looking up deals" },
        { type: "lookup", label: "Reading deal 3" },
        { type: "answer", text: "Acme renewal." },
        { type: "done", messages: [] },
      ),
    );
    expect(await screen.findByText("Acme renewal.")).toBeInTheDocument();
    const lines = within(panel()).getAllByRole("listitem");
    expect(lines.map((l) => l.textContent)).toEqual([
      "Looking up deals",
      "Reading deal 3",
    ]);
    expect(screen.queryByLabelText("Working")).not.toBeInTheDocument();
  });

  it("shows answers as plain text, exactly as written (R93)", async () => {
    const user = userEvent.setup({ delay: null });
    const text =
      "Note: <b>bold</b>\nSee [a link](https://example.com) and **Markdown**";
    answering({ type: "answer", text }, { type: "done", messages: [] });
    renderApp();
    await openPanel(user);
    await user.type(box(), "Notes?{Enter}");
    const answer = await screen.findByText(/Note: <b>bold<\/b>/);
    expect(answer.textContent).toBe(text);
    expect(panel().querySelector("b, strong, a")).toBeNull();
  });

  it("says the Copilot isn't set up, with the box off, when there's no key (R96)", async () => {
    const user = userEvent.setup({ delay: null });
    fakeApi({ "GET /copilot": { ready: false, model: "openrouter/free" } });
    renderApp();
    await user.click(copilotButton());
    expect(
      await within(panel()).findByText(ERROR_MESSAGES.no_key),
    ).toBeVisible();
    expect(box()).toBeDisabled();
    expect(within(panel()).queryByText(/Which deals close/)).toBeNull();
  });

  it.each([
    ["rate_limited", "The free model's limit is reached."],
    ["bad_key", "OpenRouter refused the Copilot's key."],
    ["no_credit", "The OpenRouter account has run out of credit."],
    ["too_many_steps", "That question needs too many steps."],
    ["failed", "The Copilot couldn't answer just now. Try again."],
  ] as const)(
    "shows the %s message and keeps what was typed (R96)",
    async (kind, message) => {
      const user = userEvent.setup({ delay: null });
      answering({ type: "error", kind });
      renderApp();
      await openPanel(user);
      await user.type(box(), "Which deals?{Enter}");
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(box()).toHaveValue("Which deals?");
      expect(box()).toBeEnabled();
    },
  );

  it("says it isn't set up when asking finds no key", async () => {
    const user = userEvent.setup({ delay: null });
    fakeApi({ "GET /copilot": READY, "POST /copilot": fail(503, "no_key") });
    renderApp();
    await openPanel(user);
    await user.type(box(), "Hi{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      ERROR_MESSAGES.no_key,
    );
    expect(box()).toHaveValue("Hi");
  });

  it("fails when the stream ends without an answer", async () => {
    const user = userEvent.setup({ delay: null });
    answering({ type: "lookup", label: "Looking up deals" });
    renderApp();
    await openPanel(user);
    await user.type(box(), "Hi{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      ERROR_MESSAGES.failed,
    );
  });

  it("drops the conversation when the session ends (R67)", async () => {
    const user = userEvent.setup({ delay: null });
    answering(
      { type: "answer", text: "Two deals." },
      { type: "done", messages: [] },
    );
    window.history.pushState({}, "", "/");
    const client = new QueryClient();
    const at = (session: Session) => (
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <SessionContext.Provider value={session}>
            <SessionGate />
          </SessionContext.Provider>
        </QueryClientProvider>
      </ThemeProvider>
    );
    const view = render(at(fakeSession()));
    await openPanel(user);
    await user.type(box(), "Which deals?{Enter}");
    expect(await screen.findByText("Two deals.")).toBeInTheDocument();

    view.rerender(at(fakeSession({ status: "signed-out" })));
    view.rerender(at(fakeSession()));
    expect(copilotButton()).toHaveAttribute("aria-expanded", "false");
    await openPanel(user);
    expect(screen.queryByText("Which deals?")).not.toBeInTheDocument();
  });
});
