import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { DealDetail } from "../api/types";
import { fakeApi, fail, renderPage } from "../test/render";
import { DealPage } from "./DealPage";
import { AUTHORED } from "../test/fixtures";

const renewal: DealDetail = {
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
  timeline: [
    {
      ...AUTHORED,
      id: 31,
      type: "note",
      contact_id: 3,
      contact_name: "Ada Lovelace",
      deal_id: 11,
      deal_name: "Acme renewal",
      organization_name: "Acme",
      description: "Sent the proposal",
      occurred_at: "2026-11-20",
      follow_up_date: null,
      done: false,
      from_stage: null,
      to_stage: null,
    },
  ],
};

const wonAlone: DealDetail = {
  ...renewal,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "won",
  probability: 100,
  is_late: false,
  expected_revenue: 12500,
  timeline: [],
};

function showDeal(deal: DealDetail, routes = {}) {
  const api = fakeApi({
    "GET /deals/11": deal,
    "GET /organizations": [],
    "GET /contacts": [],
    ...routes,
  });
  renderPage(<DealPage />, { path: "/deals/11", route: "/deals/:id" });
  return api;
}

const details = () => screen.getByRole("region", { name: "Details" });
const stageButton = (name: string) =>
  within(screen.getByRole("group", { name: "Change stage" })).getByRole(
    "button",
    { name },
  );

describe("DealPage", () => {
  it("shows the deal's figures, links and timeline", async () => {
    showDeal(renewal);
    expect(
      await screen.findByRole("heading", { name: "Acme renewal" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Late").length).toBeGreaterThan(0);
    expect(stageButton("Proposal")).toHaveAttribute("aria-pressed", "true");
    expect(stageButton("Won")).toHaveAttribute("aria-pressed", "false");

    expect(within(details()).getByText("$12,500 USD")).toBeInTheDocument();
    expect(within(details()).getByText("50%")).toBeInTheDocument();
    expect(within(details()).getByText("$6,250 USD")).toBeInTheDocument();
    expect(within(details()).getByText("Expected close")).toBeInTheDocument();
    expect(within(details()).getByText("1 Oct 2026")).toBeInTheDocument();
    expect(
      within(details()).getByRole("link", { name: "Acme" }),
    ).toHaveAttribute("href", "/organizations/7");
    expect(
      within(details()).getByRole("link", { name: "Ada Lovelace" }),
    ).toHaveAttribute("href", "/contacts/3");

    expect(screen.getByText("Sent the proposal")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Activities logged here also show on Ada Lovelace's timeline.",
      ),
    ).toBeInTheDocument();
  });

  it("shows a closed deal with no organization or contact", async () => {
    showDeal(wonAlone);
    await screen.findByRole("heading", { name: "Acme renewal" });
    expect(screen.getByText(/No organization/)).toBeInTheDocument();
    expect(within(details()).getByText("Closed")).toBeInTheDocument();
    expect(within(details()).getAllByText("None")).toHaveLength(2);
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
    expect(
      within(details()).getByText(/^Added by Sam Rivera on/),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Notes, calls, emails and changes of stage, newest first.",
      ),
    ).toBeInTheDocument();
  });

  it("says so when the deal can't load", async () => {
    showDeal(renewal, { "GET /deals/11": fail(404, "Deal not found") });
    expect(
      await screen.findByText("Couldn't load this page: Deal not found"),
    ).toBeInTheDocument();
  });

  it("moves the deal to another stage", async () => {
    const api = showDeal(renewal, {
      "PATCH /deals/11": (body: unknown) => ({
        ...renewal,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("heading", { name: "Acme renewal" });
    await user.click(stageButton("Negotiation"));
    expect(await screen.findByText("Moved to Negotiation")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "PATCH")?.body).toEqual({
      stage: "negotiation",
    });
  });

  it("does nothing when the current stage is clicked", async () => {
    const api = showDeal(renewal);
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("heading", { name: "Acme renewal" });
    await user.click(stageButton("Proposal"));
    expect(api.calls.some((c) => c.method === "PATCH")).toBe(false);
  });

  it("says why a move failed", async () => {
    showDeal(renewal, { "PATCH /deals/11": fail(409, "Deal was changed") });
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("heading", { name: "Acme renewal" });
    await user.click(stageButton("Won"));
    expect(
      await screen.findByText("Couldn't move to Won: Deal was changed"),
    ).toBeInTheDocument();
  });

  it("edits the deal in the side panel", async () => {
    const api = showDeal(renewal, {
      "PATCH /deals/11": (body: unknown) => ({
        ...renewal,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const panel = await screen.findByRole("dialog", {
      name: "Edit Acme renewal",
    });
    const name = within(panel).getByLabelText(/Name/);
    await user.clear(name);
    await user.type(name, "Acme renewal 2027");
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      name: "Acme renewal 2027",
    });
  });

  it("deletes the deal and goes back to the list", async () => {
    const api = showDeal(renewal, {
      "GET /deals/11/delete-impact": { activities: 0 },
      "DELETE /deals/11": undefined,
    });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Acme renewal?",
    });
    await within(dialog).findByText("It has no activities.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
    expect(await screen.findByText("Deleted Acme renewal")).toBeInTheDocument();
    expect(api.calls).toContainEqual(
      expect.objectContaining({ method: "DELETE", path: "/deals/11" }),
    );
  });

  it("stays on the page when the delete is cancelled", async () => {
    showDeal(renewal, { "GET /deals/11/delete-impact": { activities: 0 } });
    const user = userEvent.setup({ delay: null });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Acme renewal" }),
    ).toBeInTheDocument();
  });
});
