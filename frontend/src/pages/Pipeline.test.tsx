import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Deal, Stage } from "../api/types";
import { expectedRevenue } from "../lib/deals";
import { STAGES, stageInfo } from "../lib/stages";
import { fakeApi, fail, renderPage } from "../test/render";
import { Pipeline } from "./Pipeline";
import { AUTHORED } from "../test/fixtures";

function deal(overrides: Partial<Deal>): Deal {
  return {
    ...AUTHORED,
    id: 1,
    name: "Deal",
    value: 10_000,
    organization_id: 1,
    organization_name: "Acme",
    contact_id: null,
    contact_name: null,
    stage: "new",
    probability: 10,
    close_date: "2027-01-15",
    position: 0,
    is_late: false,
    expected_revenue: 1_000,
    ...overrides,
  };
}

const startingDeals = () => [
  deal({ id: 1, name: "Acme renewal", position: 0 }),
  deal({
    id: 2,
    name: "Globex pilot",
    position: 1,
    value: 20_000,
    expected_revenue: 2_000,
    organization_name: null,
    is_late: true,
    close_date: "2026-01-01",
  }),
  deal({
    id: 3,
    name: "Initech upgrade",
    stage: "won",
    probability: 100,
    value: 5_000,
    expected_revenue: 5_000,
  }),
];

// jsdom has no layout, so lay the board out as a browser would: columns side by side,
// cards stacked in each. The drag overlay sits where the card it copies does.
const COLUMN = { width: 150, gap: 10 };
const CARD = { top: 100, height: 80, gap: 20 };

function layout(el: Element): DOMRect {
  const column = el.closest<HTMLElement>("section.column");
  const stageIndex = STAGES.findIndex((s) => s.key === column?.dataset.stage);
  const left = stageIndex * (COLUMN.width + COLUMN.gap);
  if (el.matches("section.column"))
    return new DOMRect(left, 0, COLUMN.width, 1000);
  if (el.matches("article.overlay-card")) {
    const original = document.querySelector("section.column .card.dragging");
    return original ? layout(original) : new DOMRect();
  }
  if (el.matches("section.column .card") && column) {
    const index = [...column.querySelectorAll(".card")].indexOf(el);
    const top = CARD.top + index * (CARD.height + CARD.gap);
    return new DOMRect(left + 5, top, COLUMN.width - 10, CARD.height);
  }
  return new DOMRect();
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      return layout(this);
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** A fake backend whose deals follow the moves it is sent. */
function showBoard(routes: Record<string, unknown> = {}) {
  let deals = startingDeals();
  const api = fakeApi({
    "GET /deals": () => deals,
    "GET /organizations": [],
    "GET /contacts": [],
    ...Object.fromEntries(
      [1, 2, 3].map((id) => [
        `POST /deals/${id}/move`,
        (body: unknown) => {
          const { stage } = body as { stage: Stage };
          const { probability } = stageInfo(stage);
          deals = deals.map((d) =>
            d.id === id
              ? {
                  ...d,
                  stage,
                  probability,
                  expected_revenue: expectedRevenue(d.value, probability),
                }
              : d,
          );
          return deals.find((d) => d.id === id);
        },
      ]),
    ),
    ...routes,
  });
  renderPage(<Pipeline />, { path: "/pipeline" });
  return api;
}

const column = (label: string) =>
  screen.getByRole("region", { name: `${label} column` });

const cardNames = (label: string) =>
  within(column(label))
    .queryAllByRole("link")
    .map((link) => link.textContent);

// A card is labelled with its deal's name, as is the link on it.
const card = (name: string) => screen.getByLabelText(name);
const findCard = (name: string) => screen.findByLabelText(name);

const moveCalls = (api: ReturnType<typeof fakeApi>) =>
  api.calls.filter((c) => c.method === "POST");

/** Picks a card up with the keyboard, moves it by arrow presses, and drops it. */
async function dragWithKeyboard(name: string, arrows: string, drop = " ") {
  const user = userEvent.setup({ delay: null });
  card(name).focus();
  await user.keyboard(" ");
  for (const key of arrows.split(" ").filter(Boolean))
    await user.keyboard(`{${key}}`);
  await user.keyboard(drop === " " ? " " : `{${drop}}`);
}

const right = (columns: number) =>
  Array(columns * 7)
    .fill("ArrowRight")
    .join(" ");
const down = (presses: number) => Array(presses).fill("ArrowDown").join(" ");

describe("Pipeline", () => {
  it("shows a column per stage, with its deals and totals", async () => {
    showBoard();
    expect(await findCard("Acme renewal")).toBeInTheDocument();
    expect(cardNames("New")).toEqual(["Acme renewal", "Globex pilot"]);
    expect(cardNames("Won")).toEqual(["Initech upgrade"]);
    expect(within(column("New")).getByText("2 deals")).toBeInTheDocument();
    expect(within(column("Won")).getByText("1 deal")).toBeInTheDocument();
    expect(screen.getByTestId("value-new")).toHaveTextContent("$30K");
    expect(screen.getByTestId("expected-new")).toHaveTextContent(
      "$3K USD expected",
    );
    expect(screen.getByTestId("board-count")).toHaveTextContent("2");
    expect(screen.getByTestId("board-value")).toHaveTextContent("$30,000");
    expect(screen.getByTestId("board-expected")).toHaveTextContent("$3,000");
  });

  it("shows each card's organization, odds, close date and lateness", async () => {
    showBoard();
    const late = await findCard("Globex pilot");
    expect(late).toHaveTextContent("No organization");
    expect(late).toHaveTextContent("Late");
    expect(late).toHaveTextContent("10%");
    expect(late).toHaveTextContent("Expected");

    const won = card("Initech upgrade");
    expect(won).toHaveTextContent("Acme");
    expect(won).toHaveTextContent("Closed");
    expect(won).not.toHaveTextContent("100%");
  });

  it("opens a deal when its card is clicked", async () => {
    showBoard();
    await userEvent.click(await findCard("Acme renewal"));
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  });

  it("opens a deal from the link on its card", async () => {
    showBoard();
    await userEvent.click(
      await screen.findByRole("link", { name: "Acme renewal" }),
    );
    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  });

  it("adds a deal from the page or from a column, and closes the form", async () => {
    showBoard();
    await findCard("Acme renewal");
    await userEvent.click(screen.getByRole("button", { name: /in Proposal$/ }));
    const panel = await screen.findByRole("dialog", { name: "Add deal" });
    expect(panel).toBeInTheDocument();
    await userEvent.click(
      within(panel).getByRole("button", { name: /cancel/i }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByRole("button", { name: /^add deal$/i }));
    expect(
      await screen.findByRole("dialog", { name: "Add deal" }),
    ).toBeInTheDocument();
  });

  it("moves a deal to another stage by keyboard and saves it", async () => {
    const api = showBoard();
    await findCard("Acme renewal");
    await dragWithKeyboard("Acme renewal", right(1));

    expect(cardNames("Qualified")).toEqual(["Acme renewal"]);
    expect(cardNames("New")).toEqual(["Globex pilot"]);
    expect(
      await screen.findByText("Acme renewal moved to Qualified"),
    ).toBeInTheDocument();
    expect(moveCalls(api)).toEqual([
      {
        method: "POST",
        path: "/deals/1/move",
        body: { stage: "qualified", before_id: null, after_id: null },
      },
    ]);
    // The board follows the stage's odds before the server replies.
    expect(screen.getByTestId("expected-qualified")).toHaveTextContent("$2.5K");
  });

  it("reorders a deal within its column without announcing a stage change", async () => {
    const api = showBoard();
    await findCard("Acme renewal");
    await dragWithKeyboard("Acme renewal", down(6));

    expect(cardNames("New")).toEqual(["Globex pilot", "Acme renewal"]);
    await waitFor(() =>
      expect(moveCalls(api)).toEqual([
        {
          method: "POST",
          path: "/deals/1/move",
          body: { stage: "new", before_id: 2, after_id: null },
        },
      ]),
    );
    expect(screen.queryByText(/Acme renewal moved to/)).not.toBeInTheDocument();
  });

  it("saves nothing when a deal is dropped where it was", async () => {
    const api = showBoard();
    await findCard("Acme renewal");
    await dragWithKeyboard("Acme renewal", "ArrowDown");

    expect(cardNames("New")).toEqual(["Acme renewal", "Globex pilot"]);
    expect(moveCalls(api)).toEqual([]);
  });

  it("leaves the board as it was when a drag is cancelled", async () => {
    const api = showBoard();
    await findCard("Acme renewal");
    await dragWithKeyboard("Acme renewal", right(1), "Escape");

    expect(cardNames("New")).toEqual(["Acme renewal", "Globex pilot"]);
    expect(moveCalls(api)).toEqual([]);
  });

  it("puts the deal back and says so when the move can't be saved", async () => {
    showBoard({ "POST /deals/2/move": fail(409, "Deal changed") });
    await findCard("Globex pilot");
    await dragWithKeyboard("Globex pilot", right(2));

    expect(
      await screen.findByText("Couldn't move Globex pilot: Deal changed"),
    ).toBeInTheDocument();
    expect(cardNames("New")).toEqual(["Acme renewal", "Globex pilot"]);
    expect(cardNames("Proposal")).toEqual([]);
  });

  it("says so when the deals can't load", async () => {
    showBoard({ "GET /deals": fail(500, "Server down") });
    expect(
      await screen.findByText("Couldn't load this page: Server down"),
    ).toBeInTheDocument();
  });
});
