import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Me } from "../api/types";
import { THEME_KEY } from "../lib/theme";
import { fakeApi, fakeSession, renderPage } from "../test/render";
import { UserMenu } from "./UserMenu";

const sam: Me = {
  id: "local-sam",
  email: "sam@accountable.example",
  name: "Sam Rivera",
  display_name: "Sam Rivera",
};

function show(me: Me = sam) {
  fakeApi({ "GET /me": me });
  const session = fakeSession();
  renderPage(<UserMenu />, { session });
  return { session, user: userEvent.setup({ delay: null }) };
}

describe("UserMenu", () => {
  it("shows the person's initials, named for screen readers (R75)", async () => {
    show();
    const button = await screen.findByRole("button", {
      name: "Account menu, Sam Rivera",
    });
    expect(button).toHaveTextContent("SR");
  });

  it("opens with the name, email and the current theme ticked", async () => {
    localStorage.setItem(THEME_KEY, "dark");
    const { user } = show();
    await user.click(
      await screen.findByRole("button", { name: "Account menu, Sam Rivera" }),
    );
    const menu = screen.getByRole("menu");
    expect(menu).toHaveTextContent("Sam Rivera");
    expect(menu).toHaveTextContent("sam@accountable.example");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(
      screen.getByRole("menuitemradio", { name: "Light" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeVisible();
  });

  it("shows the email once for someone without a name", async () => {
    const { user } = show({
      id: "local-jo",
      email: "jo@accountable.example",
      name: null,
      display_name: "jo@accountable.example",
    });
    const button = await screen.findByRole("button", {
      name: "Account menu, jo@accountable.example",
    });
    expect(button).toHaveTextContent(/^J$/);
    await user.click(button);
    expect(screen.getAllByText("jo@accountable.example")).toHaveLength(1);
  });

  it("switches the theme at once (R60)", async () => {
    const { user } = show();
    await user.click(
      await screen.findByRole("button", { name: /^Account menu/ }),
    );
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("signs out (R67)", async () => {
    const { session, user } = show();
    await user.click(
      await screen.findByRole("button", { name: /^Account menu/ }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(session.signOut).toHaveBeenCalledOnce();
  });
});
