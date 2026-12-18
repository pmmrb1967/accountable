import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { SessionContext } from "../auth/session";
import { ThemeProvider } from "../lib/theme";
import { fakeApi, fakeSession } from "../test/render";
import { AppShell } from "./AppShell";
import { CopilotProvider } from "./copilot/CopilotContext";

function renderShell(path: string, session = fakeSession()) {
  const view = render(
    <ThemeProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SessionContext.Provider value={session}>
          <CopilotProvider>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="/" element={<h1>Dashboard page</h1>} />
                  <Route path="/deals" element={<h1>Deals page</h1>} />
                  <Route path="/pipeline" element={<h1>Pipeline page</h1>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </CopilotProvider>
        </SessionContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { ...view, session };
}

const sections = () => screen.getByRole("navigation", { name: "Sections" });

describe("AppShell", () => {
  it("shows the page with the five sections, marking the current one", () => {
    renderShell("/deals");
    expect(
      screen.getByRole("heading", { name: "Deals page" }),
    ).toBeInTheDocument();
    const links = screen.getAllByRole("link").map((l) => l.textContent);
    expect(links).toEqual(
      expect.arrayContaining([
        "Dashboard",
        "Organizations",
        "Contacts",
        "Deals",
        "Pipeline",
      ]),
    );
    expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(sections()).toBeInTheDocument();
  });

  it("moves between sections", async () => {
    const user = userEvent.setup({ delay: null });
    renderShell("/deals");
    await user.click(screen.getByRole("link", { name: "Pipeline" }));
    expect(
      screen.getByRole("heading", { name: "Pipeline page" }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("link", { name: "Accountable, dashboard" }),
    );
    expect(
      screen.getByRole("heading", { name: "Dashboard page" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("has, in order: wordmark, sections, search, the Copilot and the user menu", async () => {
    fakeApi({
      "GET /me": {
        id: "local-sam",
        email: "sam@accountable.example",
        name: "Sam Rivera",
        display_name: "Sam Rivera",
      },
    });
    renderShell("/deals");
    const menu = await screen.findByRole("button", {
      name: "Account menu, Sam Rivera",
    });
    const order = [
      screen.getByRole("link", { name: "Accountable, dashboard" }),
      sections(),
      screen.getByRole("combobox", { name: "Search" }),
      screen.getByRole("button", { name: "Copilot", expanded: false }),
      menu,
    ];
    for (let i = 1; i < order.length; i++)
      expect(
        order[i - 1].compareDocumentPosition(order[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /mode$/ }),
    ).not.toBeInTheDocument();
  });
});
