import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { OrganizationRow } from "../api/types";
import { fakeApi, fail, renderPage } from "../test/render";
import { Organizations, websiteHost } from "./Organizations";
import { AUTHORED } from "../test/fixtures";

const acme: OrganizationRow = {
  ...AUTHORED,
  id: 1,
  name: "Acme",
  industry: "Retail",
  website: "https://acme.example/",
  notes: null,
  contact_count: 2,
  open_deal_count: 1,
  open_value: 12500,
};
const globex: OrganizationRow = {
  ...AUTHORED,
  id: 2,
  name: "Globex",
  industry: null,
  website: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
};

function showOrganizations(routes: Record<string, unknown> = {}) {
  const api = fakeApi({ "GET /organizations": [acme, globex], ...routes });
  renderPage(<Organizations />, { path: "/organizations" });
  return api;
}

describe("Organizations", () => {
  it("lists the organizations with their website, counts and open value", async () => {
    showOrganizations();
    const row = (await screen.findByRole("link", { name: "Acme" })).closest(
      "tr",
    )!;
    expect(
      within(row).getByRole("link", { name: "acme.example" }),
    ).toHaveAttribute("href", "https://acme.example/");
    expect(within(row).getByText("Retail")).toBeInTheDocument();
    expect(within(row).getByText("$12,500 USD")).toBeInTheDocument();
    expect(
      screen.getByText("2 organizations we do business with"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
  });

  it("says so when the list can't load", async () => {
    showOrganizations({ "GET /organizations": fail() });
    expect(
      await screen.findByText("Couldn't load this page: Server error"),
    ).toBeInTheDocument();
  });

  it("adds an organization from the side panel", async () => {
    const api = showOrganizations({
      "POST /organizations": (body: unknown) => ({
        id: 3,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("link", { name: "Acme" });
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    const panel = await screen.findByRole("dialog", {
      name: "Add organization",
    });
    await user.type(within(panel).getByLabelText(/Name/), "Initech");
    await user.click(
      within(panel).getByRole("button", { name: "Add organization" }),
    );
    expect(await screen.findByText("Added Initech")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "POST")?.body).toMatchObject({
      name: "Initech",
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("edits an organization from its row", async () => {
    const api = showOrganizations({
      "PATCH /organizations/1": (body: unknown) => ({
        ...acme,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Edit Acme" }));
    const panel = await screen.findByRole("dialog", { name: "Edit Acme" });
    const name = within(panel).getByLabelText(/Name/);
    expect(name).toHaveValue("Acme");
    await user.clear(name);
    await user.type(name, "Acme Corp");
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      name: "Acme Corp",
    });
  });

  it("deletes an organization after saying what happens to its records", async () => {
    const api = showOrganizations({
      "GET /organizations/1/delete-impact": { contacts: 2, deals: 1 },
      "DELETE /organizations/1": undefined,
    });
    const user = userEvent.setup({ delay: null });
    await user.click(
      await screen.findByRole("button", { name: "Delete Acme" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Acme?",
    });
    expect(
      await within(dialog).findByText(
        "Its 2 contacts and 1 deal will be kept, with no organization.",
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted Acme")).toBeInTheDocument();
    expect(api.calls).toContainEqual(
      expect.objectContaining({ method: "DELETE", path: "/organizations/1" }),
    );
  });

  it("keeps the organization when the delete is cancelled", async () => {
    const api = showOrganizations({
      "GET /organizations/2/delete-impact": { contacts: 0, deals: 0 },
    });
    const user = userEvent.setup({ delay: null });
    await user.click(
      await screen.findByRole("button", { name: "Delete Globex" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(api.calls.some((c) => c.method === "DELETE")).toBe(false);
  });
});

describe("websiteHost", () => {
  it("shows a website without its scheme or trailing slash", () => {
    expect(websiteHost("https://acme.example/")).toBe("acme.example");
    expect(websiteHost("http://globex.example/shop")).toBe(
      "globex.example/shop",
    );
    expect(websiteHost(null)).toBe("");
  });
});
