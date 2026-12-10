import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Contact } from "../api/types";
import { fakeApi, fail, renderPage } from "../test/render";
import { Contacts } from "./Contacts";
import { AUTHORED } from "../test/fixtures";

const ada: Contact = {
  ...AUTHORED,
  id: 1,
  name: "Ada Lovelace",
  email: "ada@acme.example",
  phone: "555-0101",
  job_title: "CTO",
  organization_id: 7,
  organization_name: "Acme",
  status: "customer",
};
const bob: Contact = {
  ...AUTHORED,
  id: 2,
  name: "Bob Stone",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
};
const cy: Contact = {
  ...bob,
  id: 3,
  name: "Cy Young",
  status: "qualified",
};

function showContacts(
  routes: Record<string, unknown> = {},
  path = "/contacts",
) {
  const api = fakeApi({
    "GET /contacts": [ada, bob, cy],
    "GET /organizations": [],
    ...routes,
  });
  renderPage(<Contacts />, { path, route: "/contacts" });
  return api;
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("link")[0].textContent);

describe("Contacts", () => {
  it("lists everyone with their organization and details", async () => {
    showContacts();
    const row = (
      await screen.findByRole("link", { name: "Ada Lovelace" })
    ).closest("tr")!;
    expect(within(row).getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/organizations/7",
    );
    expect(within(row).getByText("Customer")).toBeInTheDocument();
    expect(within(row).getByText("CTO")).toBeInTheDocument();
    expect(within(row).getByText("ada@acme.example")).toBeInTheDocument();
    expect(within(row).getByText("555-0101")).toBeInTheDocument();
    const bobRow = screen
      .getByRole("link", { name: "Bob Stone" })
      .closest("tr")!;
    expect(within(bobRow).getByText("None")).toBeInTheDocument();
    expect(
      screen.getByText("3 people we deal with, from leads to customers"),
    ).toBeInTheDocument();
  });

  it("says so when the list can't load", async () => {
    showContacts({ "GET /contacts": fail(500, "Database down") });
    expect(
      await screen.findByText("Couldn't load this page: Database down"),
    ).toBeInTheDocument();
  });

  it("filters by status, with a count on each choice", async () => {
    showContacts();
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    const filter = screen.getByRole("group", { name: "Filter by status" });
    expect(
      within(filter).getByRole("button", { name: "All 3" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(
      within(filter).getByRole("button", { name: /^Leads\s*1$/ }),
    );
    expect(names()).toEqual(["Bob Stone"]);
    expect(
      within(filter).getByRole("button", { name: /^Leads\s*1$/ }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(
      within(filter).getByRole("button", { name: /^Customers\s*1$/ }),
    );
    expect(names()).toEqual(["Ada Lovelace"]);

    await user.click(within(filter).getByRole("button", { name: "All 3" }));
    expect(names()).toHaveLength(3);
  });

  it("opens on the status in the address", async () => {
    showContacts({}, "/contacts?status=qualified");
    await screen.findByRole("link", { name: "Cy Young" });
    expect(names()).toEqual(["Cy Young"]);
  });

  it("shows everyone when the status in the address is unknown", async () => {
    showContacts({}, "/contacts?status=bogus");
    await screen.findByRole("link", { name: "Cy Young" });
    expect(names()).toHaveLength(3);
  });

  it("says when no one has the chosen status", async () => {
    showContacts({ "GET /contacts": [bob] }, "/contacts?status=customer");
    expect(
      await screen.findByText("No contacts with the Customer status."),
    ).toBeInTheDocument();
  });

  it("sorts by status from lead to customer", async () => {
    showContacts();
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    await user.click(screen.getByRole("button", { name: /Status/ }));
    expect(names()).toEqual(["Bob Stone", "Cy Young", "Ada Lovelace"]);
  });

  it("adds a contact from the side panel", async () => {
    const api = showContacts({
      "POST /contacts": (body: unknown) => ({
        ...bob,
        id: 9,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    const panel = await screen.findByRole("dialog", { name: "Add contact" });
    await user.type(within(panel).getByLabelText(/Name/), "Grace Hopper");
    await user.click(
      within(panel).getByRole("button", { name: "Add contact" }),
    );
    expect(await screen.findByText("Added Grace Hopper")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "POST")?.body).toMatchObject({
      name: "Grace Hopper",
    });
  });

  it("edits a contact from its row and closes the panel on cancel", async () => {
    showContacts();
    const user = userEvent.setup({ delay: null });
    await user.click(
      await screen.findByRole("button", { name: "Edit Ada Lovelace" }),
    );
    const panel = await screen.findByRole("dialog", {
      name: "Edit Ada Lovelace",
    });
    expect(within(panel).getByLabelText(/Name/)).toHaveValue("Ada Lovelace");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("deletes a contact after saying what goes with them", async () => {
    const api = showContacts({
      "GET /contacts/2/delete-impact": {
        activities: 0,
        activities_on_deals: 0,
        deals: 0,
      },
      "DELETE /contacts/2": undefined,
    });
    const user = userEvent.setup({ delay: null });
    await user.click(
      await screen.findByRole("button", { name: "Delete Bob Stone" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Bob Stone?",
    });
    expect(
      await within(dialog).findByText("They have no activities or deals."),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted Bob Stone")).toBeInTheDocument();
    expect(api.calls).toContainEqual(
      expect.objectContaining({ method: "DELETE", path: "/contacts/2" }),
    );
  });
});
