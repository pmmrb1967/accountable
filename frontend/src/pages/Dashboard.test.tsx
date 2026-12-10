import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Activity, Dashboard as DashboardData } from "../api/types";
import { useMode } from "../lib/theme";
import { fakeApi, fail, renderPage } from "../test/render";
import { Dashboard } from "./Dashboard";
import { AUTHORED } from "../test/fixtures";

function activity(overrides: Partial<Activity>): Activity {
  return {
    ...AUTHORED,
    id: 1,
    type: "call",
    contact_id: 7,
    contact_name: "Ada Lovelace",
    deal_id: null,
    deal_name: null,
    organization_name: "Acme",
    description: "Call back",
    occurred_at: "2026-11-20T10:00:00",
    follow_up_date: "2026-11-30",
    done: false,
    from_stage: null,
    to_stage: null,
    ...overrides,
  };
}

function dashboard(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    today: "2026-11-28",
    tiles: {
      open_value: 150_000,
      open_count: 3,
      expected_revenue: 40_000,
      won_this_month_value: 25_000,
      won_this_month_count: 2,
      overdue_follow_ups: 1,
      due_today_follow_ups: 1,
      late_deals: 2,
    },
    stages: [
      { stage: "new", count: 1, value: 100_000, expected_revenue: 10_000 },
      { stage: "qualified", count: 1, value: 50_000, expected_revenue: 12_500 },
      { stage: "proposal", count: 0, value: 0, expected_revenue: 0 },
      { stage: "negotiation", count: 1, value: 0, expected_revenue: 0 },
      { stage: "won", count: 4, value: 80_000, expected_revenue: 80_000 },
      { stage: "lost", count: 1, value: 5_000, expected_revenue: 0 },
    ],
    months: [
      { month: "2026-10", label: "Oct", won_count: 1, won_value: 10_000 },
      { month: "2026-11", label: "Nov", won_count: 2, won_value: 25_000 },
    ],
    funnel: [
      { stage: "new", value: 200_000, count: 6 },
      { stage: "won", value: 0, count: 0 },
    ],
    follow_ups: {
      overdue: [
        activity({
          id: 11,
          description: "Send the proposal",
          deal_id: 3,
          deal_name: "Acme renewal",
          follow_up_date: "2026-11-25",
        }),
      ],
      today: [
        activity({
          id: 12,
          description: "Check in",
          contact_name: "Grace Hopper",
          organization_name: null,
          follow_up_date: "2026-11-28",
        }),
      ],
      soon: [],
    },
    recent: [
      activity({
        id: 21,
        type: "stage_change",
        deal_id: 3,
        deal_name: "Acme renewal",
        description: "Moved from New to Qualified",
        created_by_name: "Alex Chen",
      }),
      activity({
        id: 22,
        type: "note",
        description: "Likes the demo",
        organization_name: null,
      }),
      activity({
        id: 23,
        type: "email",
        description: "Sent pricing",
        created_by_name: "Sample data",
      }),
    ],
    ...overrides,
  };
}

const showDashboard = (data: unknown, routes = {}) => {
  const api = fakeApi({ "GET /dashboard": data, ...routes });
  renderPage(<Dashboard />, { path: "/" });
  return api;
};

describe("Dashboard", () => {
  // The first chart render in a worker compiles recharts (instrumented for
  // coverage), which takes most of a second under the full suite. That one-off
  // cost isn't what any test checks, so pay it here, before the first test.
  beforeAll(async () => {
    showDashboard(dashboard());
    await screen.findByText(/3 open deals/);
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the open pipeline headline and the tiles", async () => {
    showDashboard(dashboard());
    expect(
      await screen.findByRole("heading", { name: /open pipeline/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/3 open deals/)).toHaveTextContent(
      /2 running late/,
    );
    expect(screen.getByText("Won in November")).toBeInTheDocument();
    expect(screen.getByTestId("tile-expected")).toHaveTextContent("40,000");
    expect(screen.getByTestId("tile-won")).toHaveTextContent("25,000");
    expect(screen.getByTestId("tile-overdue")).toHaveTextContent("1");
    expect(screen.getByText("1 due today")).toBeInTheDocument();
  });

  it("leaves out the late count when no deal is late", async () => {
    const data = dashboard();
    data.tiles.late_deals = 0;
    showDashboard(data);
    expect(await screen.findByText(/3 open deals/)).not.toHaveTextContent(
      /running late/,
    );
  });

  it("splits the open value by stage, each linking to the pipeline", async () => {
    showDashboard(dashboard());
    const band = await screen.findByRole("list", {
      name: "Open value by stage",
    });
    const stages = within(band).getAllByRole("listitem");
    expect(stages.map((s) => s.getAttribute("aria-label"))).toEqual([
      expect.stringMatching(/^New: 1 deal, .*100,000/),
      expect.stringMatching(/^Qualified: 1 deal/),
      expect.stringMatching(/^Proposal: 0 deals/),
      expect.stringMatching(/^Negotiation: 1 deal/),
    ]);
    stages.forEach((s) => expect(s).toHaveAttribute("href", "/pipeline"));
  });

  it("still shows every stage when nothing is open", async () => {
    const data = dashboard();
    data.stages = data.stages.map((s) => ({ ...s, value: 0 }));
    showDashboard(data);
    const band = await screen.findByRole("list", {
      name: "Open value by stage",
    });
    expect(within(band).getAllByRole("listitem")).toHaveLength(4);
  });

  it("charts revenue and deals won by month", async () => {
    showDashboard(dashboard());
    expect(await screen.findByText(/35,000 USD in all/)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /line chart of revenue won/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /bar chart of deals won/i }),
    ).toBeInTheDocument();
  });

  it("shows how much value reached each funnel stage", async () => {
    showDashboard(dashboard());
    const funnel = await screen.findByRole("list", {
      name: "Value that reached each stage",
    });
    const steps = within(funnel).getAllByRole("listitem");
    expect(steps[0]).toHaveAccessibleName(/^New: .*200,000/);
    expect(steps[0]).toHaveTextContent("6 deals");
    expect(steps[1]).toHaveTextContent("0 deals");
  });

  it("groups follow-ups and links each to its record", async () => {
    showDashboard(dashboard());
    const overdue = await screen.findByRole("group", { name: "Overdue" });
    expect(within(overdue).getByText("Send the proposal")).toBeInTheDocument();
    expect(
      within(overdue).getByRole("link", { name: "Acme renewal" }),
    ).toHaveAttribute("href", "/deals/3");
    expect(overdue).toHaveTextContent("· Ada Lovelace");

    const today = screen.getByRole("group", { name: "Today" });
    expect(
      within(today).getByRole("link", { name: "Grace Hopper" }),
    ).toHaveAttribute("href", "/contacts/7");
    expect(
      screen.queryByRole("group", { name: "Coming up" }),
    ).not.toBeInTheDocument();
  });

  it("says so when there is nothing to follow up or nothing logged", async () => {
    showDashboard(
      dashboard({
        follow_ups: { overdue: [], today: [], soon: [] },
        recent: [],
      }),
    );
    expect(
      await screen.findByText(/nothing to follow up/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
  });

  it("marks a follow-up done", async () => {
    const api = showDashboard(dashboard(), {
      "PATCH /activities/11": (body: unknown) => ({
        id: 11,
        ...(body as object),
      }),
    });
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mark done: Send the proposal",
      }),
    );
    expect(
      await screen.findByText("Follow-up marked done"),
    ).toBeInTheDocument();
    expect(api.calls).toContainEqual({
      method: "PATCH",
      path: "/activities/11",
      body: { done: true },
    });
  });

  it("says so when a follow-up can't be marked done", async () => {
    showDashboard(dashboard(), { "PATCH /activities/12": fail(500, "Boom") });
    await userEvent.click(
      await screen.findByRole("button", { name: "Mark done: Check in" }),
    );
    expect(
      await screen.findByText("Couldn't mark the follow-up done: Boom"),
    ).toBeInTheDocument();
  });

  it("lists recent activity, with stage changes told by deal", async () => {
    showDashboard(dashboard());
    const recent = await screen.findByRole("heading", {
      name: "Recent activity",
    });
    const list = within(recent.closest("section")!).getAllByRole("listitem");
    expect(list[0]).toHaveTextContent(
      "Acme renewal moved from New to Qualified",
    );
    expect(list[0]).toHaveTextContent("· Acme ·");
    expect(list[1]).toHaveTextContent("Likes the demo");
    expect(list[1]).not.toHaveTextContent("Acme");
    expect(list[2]).toHaveTextContent("Sent pricing");
  });

  it("says who added each recent activity (R47)", async () => {
    showDashboard(dashboard());
    const recent = await screen.findByRole("heading", {
      name: "Recent activity",
    });
    const list = within(recent.closest("section")!).getAllByRole("listitem");
    expect(list[0]).toHaveTextContent("· Alex Chen ·");
    expect(list[1]).toHaveTextContent("· Sam Rivera ·");
    expect(list[2]).toHaveTextContent("· Sample data ·");
  });

  it("says so when the dashboard can't load", async () => {
    showDashboard(fail(500, "Server down"));
    expect(
      await screen.findByText("Couldn't load this page: Server down"),
    ).toBeInTheDocument();
  });

  it("shows a loading state first", async () => {
    showDashboard(dashboard());
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("Loading…")).not.toBeInTheDocument(),
    );
  });

  it("draws the charts in the mode's token colors and redraws them when it changes", async () => {
    // global.css isn't loaded in unit tests; these stand in for its tokens.
    const tokens = document.createElement("style");
    tokens.textContent = `
      :root { --chart-line: #073b4c; --chart-bar: #06d6a0; --chart-grid: #e6ebed; }
      :root[data-theme="dark"] { --chart-line: #cdd8db; --chart-bar: #04a77d; --chart-grid: #1a3a44; }
    `;
    document.head.append(tokens);
    try {
      const user = userEvent.setup({ delay: null });
      fakeApi({ "GET /dashboard": dashboard() });
      renderPage(
        <>
          <ModeSwitch />
          <Dashboard />
        </>,
      );
      await screen.findByText(/35,000 USD in all/);
      const strokes = () =>
        [...document.querySelectorAll(".chart [stroke]")].map((e) =>
          e.getAttribute("stroke"),
        );
      const fills = () =>
        [...document.querySelectorAll(".chart [fill]")].map((e) =>
          e.getAttribute("fill"),
        );
      expect(strokes()).toContain("#073b4c");
      expect(fills()).toContain("#06d6a0");
      expect(screen.getByText(/this month in Midnight/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Switch mode" }));
      expect(strokes()).toContain("#cdd8db");
      expect(strokes()).not.toContain("#073b4c");
      expect(fills()).toContain("#04a77d");
      expect(fills()).not.toContain("#06d6a0");
      // Sea Mist takes Midnight's place in dark mode (concern 15).
      expect(screen.getByText(/this month in Sea Mist/)).toBeInTheDocument();
    } finally {
      tokens.remove();
    }
  });
});

function ModeSwitch() {
  const { mode, setChoice } = useMode();
  return (
    <button
      type="button"
      onClick={() => setChoice(mode === "dark" ? "light" : "dark")}
    >
      Switch mode
    </button>
  );
}
