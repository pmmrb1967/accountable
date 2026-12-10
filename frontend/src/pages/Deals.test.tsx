import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Deal } from "../api/types";
import { fakeApi, fail, renderPage } from "../test/render";
import { Deals } from "./Deals";
import { AUTHORED } from "../test/fixtures";

const renewal: Deal = {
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
const pilot: Deal = {
  ...AUTHORED,
  id: 12,
  name: "Globex pilot",
  value: 4000,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "new",
  probability: 10,
  close_date: null,
  position: 0,
  is_late: false,
  expected_revenue: 400,
};
const lost: Deal = {
  ...pilot,
  id: 13,
  name: "Initech upgrade",
  stage: "lost",
  probability: 0,
  expected_revenue: 0,
};

function showDeals(routes: Record<string, unknown> = {}) {
  const api = fakeApi({
    "GET /deals": [renewal, pilot, lost],
    "GET /organizations": [],
    "GET /contacts": [],
    ...routes,
  });
  renderPage(<Deals />, { path: "/deals" });
  return api;
}

const dealNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("link")[0].textContent);

describe("Deals", () => {
  it("lists the deals with their links, stage, money and close date", async () => {
    showDeals();
    const row = (
      await screen.findByRole("link", { name: "Acme renewal" })
    ).closest("tr")!;
    expect(within(row).getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/organizations/7",
    );
    expect(
      within(row).getByRole("link", { name: "Ada Lovelace" }),
    ).toHaveAttribute("href", "/contacts/3");
    expect(within(row).getByText("Proposal")).toBeInTheDocument();
    expect(within(row).getByText("$12,500 USD")).toBeInTheDocument();
    expect(within(row).getByText("50%")).toBeInTheDocument();
    expect(within(row).getByText("$6,250 USD")).toBeInTheDocument();
    expect(within(row).getByText(/1 Oct 2026/)).toBeInTheDocument();
    expect(within(row).getByText("Late")).toBeInTheDocument();

    const pilotRow = screen
      .getByRole("link", { name: "Globex pilot" })
      .closest("tr")!;
    expect(within(pilotRow).getAllByText("None")).toHaveLength(2);
    expect(within(pilotRow).queryByText("Late")).not.toBeInTheDocument();

    expect(screen.getByText("3 deals, 1 running late")).toBeInTheDocument();
  });

  it("leaves out the late count when nothing is late", async () => {
    showDeals({ "GET /deals": [pilot] });
    expect(await screen.findByText("1 deal")).toBeInTheDocument();
  });

  it("says so when the list can't load", async () => {
    showDeals({ "GET /deals": fail() });
    expect(
      await screen.findByText("Couldn't load this page: Server error"),
    ).toBeInTheDocument();
  });

  it("sorts by stage in pipeline order", async () => {
    showDeals();
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("link", { name: "Acme renewal" });
    await user.click(screen.getByRole("button", { name: /Stage/ }));
    expect(dealNames()).toEqual([
      "Globex pilot",
      "Acme renewal",
      "Initech upgrade",
    ]);
  });

  it("adds a deal from the side panel", async () => {
    const api = showDeals({
      "POST /deals": (body: unknown) => ({
        ...pilot,
        id: 20,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    await screen.findByRole("link", { name: "Acme renewal" });
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    const panel = await screen.findByRole("dialog", { name: "Add deal" });
    await user.type(within(panel).getByLabelText(/Name/), "Umbrella deal");
    await user.type(within(panel).getByLabelText(/Value/), "9000");
    await user.click(within(panel).getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Added Umbrella deal")).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "POST")?.body).toMatchObject({
      name: "Umbrella deal",
      value: 9000,
    });
  });

  it("edits a deal from its row", async () => {
    showDeals();
    const user = userEvent.setup({ delay: null });
    await user.click(
      await screen.findByRole("button", { name: "Edit Acme renewal" }),
    );
    const panel = await screen.findByRole("dialog", {
      name: "Edit Acme renewal",
    });
    expect(within(panel).getByLabelText(/Name/)).toHaveValue("Acme renewal");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("deletes a deal after saying what goes with it", async () => {
    const api = showDeals({
      "GET /deals/12/delete-impact": { activities: 2 },
      "DELETE /deals/12": undefined,
    });
    const user = userEvent.setup({ delay: null });
    await user.click(
      await screen.findByRole("button", { name: "Delete Globex pilot" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Globex pilot?",
    });
    await within(dialog).findByText(
      "Its 2 activities will be deleted, including stage changes.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted Globex pilot")).toBeInTheDocument();
    expect(api.calls).toContainEqual(
      expect.objectContaining({ method: "DELETE", path: "/deals/12" }),
    );
  });
});
