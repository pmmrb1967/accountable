import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { SearchResults } from "../api/types";
import { fakeApi, renderPage, stubLayout } from "../test/render";
import { SearchBox } from "./SearchBox";

const results: SearchResults = {
  organizations: [{ id: 3, name: "Acme", industry: "Logistics" }],
  contacts: [
    { id: 7, name: "Ada Acmeson", organization_name: "Acme" },
    { id: 8, name: "Bo Placid", organization_name: null },
  ],
  deals: [
    {
      id: 5,
      name: "Acme renewal",
      organization_name: "Acme",
      stage: "proposal",
    },
  ],
};

function show(found: SearchResults = results) {
  const asked: (string | null)[] = [];
  fakeApi({
    "GET /search": (_body: unknown, url: URL) => {
      asked.push(url.searchParams.get("q"));
      return found;
    },
  });
  renderPage(
    <>
      <SearchBox />
      <input aria-label="Another field" />
    </>,
  );
  return { asked, user: userEvent.setup({ delay: null }) };
}

const box = () => screen.getByRole("combobox", { name: "Search" });
const options = () => screen.getAllByRole("option");

beforeEach(stubLayout);

describe("SearchBox", () => {
  it("shows matches grouped, each with its detail (R71, R73)", async () => {
    const { asked, user } = show();
    expect(box()).toHaveAttribute("placeholder", "Search");
    await user.click(box());
    await user.paste("ACME");
    const groups = await screen.findAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-labelledby"))).toHaveLength(
      3,
    );
    expect(
      within(screen.getByRole("group", { name: "Organizations" })).getByRole(
        "option",
      ),
    ).toHaveTextContent("AcmeLogistics");
    const contacts = within(
      screen.getByRole("group", { name: "Contacts" }),
    ).getAllByRole("option");
    expect(contacts[0]).toHaveTextContent("Ada AcmesonAcme");
    expect(contacts[1]).toHaveTextContent(/^Bo Placid$/);
    expect(
      within(screen.getByRole("group", { name: "Deals" })).getByRole("option"),
    ).toHaveTextContent("Acme renewalAcmeProposal");
    expect(asked).toEqual(["ACME"]);
  });

  it("never shows or opens the results of an earlier search (R73)", async () => {
    const acmex: SearchResults = {
      organizations: [{ id: 9, name: "Acmex Ltd", industry: null }],
      contacts: [],
      deals: [],
    };
    fakeApi({
      "GET /search": (_body: unknown, url: URL) =>
        url.searchParams.get("q") === "acme" ? results : acmex,
    });
    renderPage(<SearchBox />);
    const user = userEvent.setup({ delay: null });
    await user.click(box());
    await user.paste("acme");
    await screen.findByRole("option", { name: /Ada Acmeson/ });

    await user.type(box(), "x");
    expect(screen.queryByRole("option", { name: /Ada Acmeson/ })).toBeNull();
    await user.keyboard("{Enter}");
    expect(screen.queryByText("Elsewhere")).toBeNull();

    expect(
      await screen.findByRole("option", { name: /Acmex Ltd/ }),
    ).toBeInTheDocument();
  });

  it("leaves out groups with nothing in them", async () => {
    const { user } = show({ ...results, contacts: [], deals: [] });
    await user.click(box());
    await user.paste("acme");
    expect(await screen.findAllByRole("group")).toHaveLength(1);
    expect(
      screen.queryByRole("group", { name: "Contacts" }),
    ).not.toBeInTheDocument();
  });

  it("opens a result from the keyboard and clears the box (R73)", async () => {
    const { user } = show();
    await user.click(box());
    await user.paste("acme");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}");
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  });

  it("opens a result on a click", async () => {
    const { user } = show();
    await user.click(box());
    await user.paste("acme");
    await user.click(
      await screen.findByRole("option", { name: /^Acme renewal/ }),
    );
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    const { user } = show();
    await user.click(box());
    await user.paste("acme");
    await screen.findAllByRole("option");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(box()).toHaveValue("acme");
  });

  it("says plainly when nothing matches (R74)", async () => {
    const { user } = show({ organizations: [], contacts: [], deals: [] });
    await user.click(box());
    await user.paste("  zzzz ");
    expect(await screen.findByText('Nothing matches "zzzz"')).toBeVisible();
  });

  it("puts the cursor in the box on / outside a field (R71)", async () => {
    const { user } = show();
    await user.keyboard("/");
    expect(box()).toHaveFocus();
    expect(box()).toHaveValue("");
    await user.click(screen.getByLabelText("Another field"));
    await user.keyboard("/");
    expect(screen.getByLabelText("Another field")).toHaveValue("/");
  });

  it("doesn't search for blank text", async () => {
    const { asked, user } = show();
    await user.click(box());
    await user.paste("   ");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(asked).toEqual([]);
  });
});
