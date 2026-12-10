import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Deal, OrganizationDetail } from "../api/types";
import { fakeApi, fail, renderPage } from "../test/render";
import { OrganizationPage } from "./OrganizationPage";
import { AUTHORED } from "../test/fixtures";

const openDeal: Deal = {
  ...AUTHORED,
  id: 11,
  name: "Acme renewal",
  value: 12500,
  organization_id: 7,
  organization_name: "Acme",
  contact_id: 3,
  contact_name: "Ada Lovelace",
  stage: "negotiation",
  probability: 75,
  close_date: "2026-10-01",
  position: 0,
  is_late: true,
  expected_revenue: 9375,
};
const wonDeal: Deal = {
  ...openDeal,
  id: 12,
  name: "Acme pilot",
  value: 4000,
  stage: "won",
  is_late: false,
};

const acme: OrganizationDetail = {
  ...AUTHORED,
  id: 7,
  name: "Acme",
  website: "https://acme.example/",
  industry: "Retail",
  notes: "Pays on time",
  contacts: [
    {
      ...AUTHORED,
      id: 3,
      name: "Ada Lovelace",
      email: null,
      phone: null,
      job_title: "CTO",
      organization_id: 7,
      organization_name: "Acme",
      status: "customer",
    },
    {
      ...AUTHORED,
      id: 4,
      name: "Bob Stone",
      email: null,
      phone: null,
      job_title: null,
      organization_id: 7,
      organization_name: "Acme",
      status: "lead",
    },
  ],
  deals: [openDeal, wonDeal],
  timeline: [],
};

const empty: OrganizationDetail = {
  ...acme,
  website: null,
  industry: null,
  notes: null,
  contacts: [],
  deals: [],
};

function showOrganization(org: OrganizationDetail, routes = {}) {
  const api = fakeApi({ "GET /organizations/7": org, ...routes });
  renderPage(<OrganizationPage />, {
    path: "/organizations/7",
    route: "/organizations/:id",
  });
  return api;
}

const region = (name: string) => screen.getByRole("region", { name });

describe("OrganizationPage", () => {
  it("shows the organization, its people, deals and open totals", async () => {
    showOrganization(acme);
    expect(
      await screen.findByRole("heading", { name: "Acme" }),
    ).toBeInTheDocument();

    const details = region("Details");
    expect(
      within(details).getByRole("link", { name: "acme.example" }),
    ).toHaveAttribute("href", "https://acme.example/");
    expect(within(details).getByText("Retail")).toBeInTheDocument();
    expect(within(details).getByText("Pays on time")).toBeInTheDocument();

    const contacts = region("Contacts");
    expect(
      within(contacts).getByRole("link", { name: "Ada Lovelace" }),
    ).toHaveAttribute("href", "/contacts/3");
    expect(within(contacts).getByText(/CTO/)).toBeInTheDocument();
    expect(within(contacts).getByText("Lead")).toBeInTheDocument();

    const deals = region("Deals");
    expect(
      within(deals).getByRole("link", { name: "Acme renewal" }),
    ).toHaveAttribute("href", "/deals/11");
    expect(within(deals).getAllByText("Late")).toHaveLength(1);
    expect(within(deals).getByText("Won")).toBeInTheDocument();

    // Only the deal still in play counts as open.
    const openDeals = screen.getByText("Open deals").nextElementSibling;
    expect(openDeals).toHaveTextContent("1");
    const openValue = screen.getByText("Open value").nextElementSibling;
    expect(openValue).toHaveTextContent("$12,500 USD");

    expect(
      screen.queryByRole("button", { name: "Log activity" }),
    ).not.toBeInTheDocument();
  });

  it("marks what an organization without details is missing", async () => {
    showOrganization(empty);
    await screen.findByRole("heading", { name: "Acme" });
    expect(screen.getByText("No industry set")).toBeInTheDocument();
    expect(within(region("Details")).getAllByText("None")).toHaveLength(3);
    expect(screen.getByText("No contacts yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
  });

  it("says who added the organization and who last changed it (R80)", async () => {
    showOrganization({
      ...empty,
      created_at: "2026-12-03T10:00:00",
      updated_at: "2026-12-05T10:00:00",
      updated_by_name: "Alex Chen",
    });
    await screen.findByRole("heading", { name: "Acme" });
    expect(
      within(region("Details")).getByText(
        "Added by Sam Rivera on 3 Dec 2026 · Last changed by Alex Chen on 5 Dec 2026",
      ),
    ).toBeVisible();
  });

  it("says so when the organization can't load", async () => {
    showOrganization(acme, { "GET /organizations/7": fail(404, "Not here") });
    expect(
      await screen.findByText("Couldn't load this page: Not here"),
    ).toBeInTheDocument();
  });

  it("edits the organization in the side panel", async () => {
    const api = showOrganization(acme, {
      "PATCH /organizations/7": (body: unknown) => ({
        ...acme,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const panel = await screen.findByRole("dialog", { name: "Edit Acme" });
    const industry = within(panel).getByLabelText("Industry");
    await user.clear(industry);
    await user.type(industry, "Wholesale");
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      industry: "Wholesale",
    });
  });

  it("deletes the organization and goes back to the list", async () => {
    const api = showOrganization(acme, {
      "GET /organizations/7/delete-impact": { contacts: 2, deals: 2 },
      "DELETE /organizations/7": undefined,
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Acme?",
    });
    await within(dialog).findByText(
      "Its 2 contacts and 2 deals will be kept, with no organization.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
    expect(await screen.findByText("Deleted Acme")).toBeInTheDocument();
    expect(api.calls).toContainEqual(
      expect.objectContaining({ method: "DELETE", path: "/organizations/7" }),
    );
  });

  it("stays on the page when the delete is cancelled", async () => {
    showOrganization(acme, {
      "GET /organizations/7/delete-impact": { contacts: 0, deals: 0 },
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Acme" })).toBeInTheDocument();
  });
});
