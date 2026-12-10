import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { ContactDetail, Deal } from "../api/types";
import { fakeApi, fail, renderPage } from "../test/render";
import { ContactPage } from "./ContactPage";
import { AUTHORED } from "../test/fixtures";

const deal: Deal = {
  ...AUTHORED,
  id: 11,
  name: "Acme renewal",
  value: 12500,
  organization_id: 7,
  organization_name: "Acme",
  contact_id: 3,
  contact_name: "Ada Lovelace",
  stage: "proposal",
  probability: 50,
  close_date: "2026-10-01",
  position: 0,
  is_late: true,
  expected_revenue: 6250,
};

const ada: ContactDetail = {
  ...AUTHORED,
  id: 3,
  name: "Ada Lovelace",
  email: "ada@acme.example",
  phone: "555-0101",
  job_title: "CTO",
  organization_id: 7,
  organization_name: "Acme",
  status: "customer",
  deals: [deal],
  timeline: [
    {
      ...AUTHORED,
      id: 21,
      type: "call",
      contact_id: 3,
      contact_name: "Ada Lovelace",
      deal_id: null,
      deal_name: null,
      organization_name: "Acme",
      description: "Talked about the renewal",
      occurred_at: "2026-11-20",
      follow_up_date: null,
      done: false,
      from_stage: null,
      to_stage: null,
    },
  ],
};

const loner: ContactDetail = {
  ...ada,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  deals: [],
  timeline: [],
};

function showContact(contact: ContactDetail, routes = {}) {
  const api = fakeApi({
    "GET /contacts/3": contact,
    "GET /organizations": [],
    ...routes,
  });
  renderPage(<ContactPage />, { path: "/contacts/3", route: "/contacts/:id" });
  return api;
}

const details = () => screen.getByRole("region", { name: "Details" });

describe("ContactPage", () => {
  it("shows the contact's details, deals and timeline", async () => {
    showContact(ada);
    expect(
      await screen.findByRole("heading", { name: "Ada Lovelace" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/CTO at Acme/)).toBeInTheDocument();
    expect(
      within(details()).getByRole("link", { name: "Acme" }),
    ).toHaveAttribute("href", "/organizations/7");
    expect(
      within(details()).getByRole("link", { name: "ada@acme.example" }),
    ).toHaveAttribute("href", "mailto:ada@acme.example");
    expect(within(details()).getByText("555-0101")).toBeInTheDocument();

    const deals = screen.getByRole("region", { name: "Deals" });
    expect(
      within(deals).getByRole("link", { name: "Acme renewal" }),
    ).toHaveAttribute("href", "/deals/11");
    expect(within(deals).getByText("Late")).toBeInTheDocument();
    expect(within(deals).getByText("$12,500 USD")).toBeInTheDocument();
    expect(within(deals).getByText("Proposal")).toBeInTheDocument();

    expect(screen.getByText("Talked about the renewal")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Log activity" }),
    ).toBeInTheDocument();
  });

  it("marks what a contact without details is missing", async () => {
    showContact(loner);
    await screen.findByRole("heading", { name: "Ada Lovelace" });
    expect(screen.getByText(/No organization/)).toBeInTheDocument();
    expect(within(details()).getAllByText("None")).toHaveLength(4);
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
  });

  it("says Sample data for a contact nobody added (R80)", async () => {
    showContact({ ...loner, created_by_name: "Sample data" });
    await screen.findByRole("heading", { name: "Ada Lovelace" });
    expect(
      within(details()).getByText(/^Added by Sample data on/),
    ).toBeVisible();
    expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
  });

  it("says so when the contact can't load", async () => {
    showContact(ada, { "GET /contacts/3": fail(404, "Contact not found") });
    expect(
      await screen.findByText("Couldn't load this page: Contact not found"),
    ).toBeInTheDocument();
  });

  it("edits the contact in the side panel", async () => {
    const api = showContact(ada, {
      "PATCH /contacts/3": (body: unknown) => ({ ...ada, ...(body as object) }),
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const panel = await screen.findByRole("dialog", {
      name: "Edit Ada Lovelace",
    });
    await user.clear(within(panel).getByLabelText("Job title"));
    await user.type(within(panel).getByLabelText("Job title"), "CEO");
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      job_title: "CEO",
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("deletes the contact and goes back to the list", async () => {
    const api = showContact(ada, {
      "GET /contacts/3/delete-impact": {
        activities: 1,
        activities_on_deals: 0,
        deals: 1,
      },
      "DELETE /contacts/3": undefined,
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Ada Lovelace?",
    });
    expect(
      await within(dialog).findByText("1 activity will be deleted."),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
    expect(await screen.findByText("Deleted Ada Lovelace")).toBeInTheDocument();
    expect(api.calls).toContainEqual(
      expect.objectContaining({ method: "DELETE", path: "/contacts/3" }),
    );
  });

  it("stays on the page when the delete is cancelled", async () => {
    showContact(ada, {
      "GET /contacts/3/delete-impact": {
        activities: 0,
        activities_on_deals: 0,
        deals: 0,
      },
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Ada Lovelace" }),
    ).toBeInTheDocument();
  });
});
