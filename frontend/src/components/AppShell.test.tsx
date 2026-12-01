import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { THEME_KEY, ThemeProvider } from "../lib/theme";
import { AppShell } from "./AppShell";

function renderShell(path: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<h1>Dashboard page</h1>} />
            <Route path="/deals" element={<h1>Deals page</h1>} />
            <Route path="/pipeline" element={<h1>Pipeline page</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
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
    const user = userEvent.setup();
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

  it("has the mode toggle on every page", () => {
    for (const path of ["/", "/deals", "/pipeline"]) {
      const { unmount } = renderShell(path);
      expect(
        screen.getByRole("button", { name: "Dark mode" }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("offers light mode when dark mode is on", () => {
    localStorage.setItem(THEME_KEY, "dark");
    renderShell("/");
    const toggle = screen.getByRole("button", { name: "Light mode" });
    expect(toggle).toHaveAttribute("title", "Light mode");
  });

  it("switches the mode, relabels the toggle and remembers the choice", async () => {
    const user = userEvent.setup();
    renderShell("/deals");
    const toggle = screen.getByRole("button", { name: "Dark mode" });
    expect(toggle).toHaveAttribute("title", "Dark mode");
    await user.click(toggle);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(toggle).toHaveAccessibleName("Light mode");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    await user.click(toggle);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(toggle).toHaveAccessibleName("Dark mode");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });
});
