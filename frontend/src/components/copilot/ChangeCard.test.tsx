import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { CopilotMessage, Proposal } from "../../api/types";
import { ThemeProvider } from "../../lib/theme";
import { AUTHORED } from "../../test/fixtures";
import { fail, fakeApi, stream } from "../../test/render";
import { ChangeCard } from "./ChangeCard";
import { CopilotProvider, useCopilot } from "./CopilotContext";
import { CopilotPanel } from "./CopilotPanel";
import type { Card } from "./conversation";

const ORG = {
  ...AUTHORED,
  id: 1,
  name: "Acme Ltd",
  website: "acme.com",
  industry: "Retail",
  notes: null,
  contact_count: 1,
  open_deal_count: 1,
  open_value: 12500,
};
const ADA = {
  ...AUTHORED,
  id: 2,
  name: "Ada Acmeson",
  email: null,
  phone: null,
  job_title: null,
  organization_id: 1,
  organization_name: "Acme Ltd",
  status: "lead",
};
const DEAL = {
  ...AUTHORED,
  id: 3,
  name: "Acme renewal",
  value: 12500,
  organization_id: 1,
  organization_name: "Acme Ltd",
  contact_id: null,
  contact_name: null,
  stage: "proposal",
  probability: 50,
  close_date: "2027-01-12",
  position: 1,
  is_late: false,
  expected_revenue: 6250,
};
const CALL = {
  ...AUTHORED,
  id: 4,
  type: "call",
  contact_id: 2,
  contact_name: "Ada Acmeson",
  deal_id: null,
  deal_name: null,
  organization_name: "Acme Ltd",
  description: "Talked pricing",
  occurred_at: "2026-12-01T10:00:00",
  follow_up_date: "2027-01-12",
  done: false,
  from_stage: null,
  to_stage: null,
};
const RECORDS = {
  "GET /organizations": [ORG],
  "GET /contacts": [ADA],
  "GET /deals": [DEAL],
  "GET /activities/4": CALL,
};

const proposal = (
  method: string,
  path: string,
  body: Record<string, unknown>,
  id = "call_0",
): Proposal => ({ id, method, path, body });

function Harness({
  proposal,
  waiting,
}: {
  proposal: Proposal;
  waiting: boolean;
}) {
  const [card, setCard] = useState<Card>({
    proposal,
    state: { status: "pending" },
  });
  return (
    <ChangeCard
      card={card}
      waiting={waiting}
      onSettle={(state, words) => setCard({ proposal, state, words })}
    />
  );
}

function renderCard(p: Proposal, waiting = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Harness proposal={p} waiting={waiting} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function linesOfCard() {
  await screen.findByRole("button", { name: "Confirm" });
  return screen.getAllByRole("listitem").map((li) => li.textContent);
}

describe("a change card", () => {
  it.each([
    [
      proposal("POST", "/api/organizations", {
        name: "Globex",
        industry: "Energy",
      }),
      "Add organization",
      ["Name: Globex", "Industry: Energy"],
    ],
    [
      proposal("POST", "/api/contacts", {
        name: "Bo Brown",
        organization_id: 1,
        status: "customer",
      }),
      "Add contact",
      ["Name: Bo Brown", "Organization: Acme Ltd", "Status: Customer"],
    ],
    [
      proposal("POST", "/api/deals", {
        name: "Globex pilot",
        value: 5000,
        close_date: "2027-01-12",
      }),
      "Add deal",
      ["Name: Globex pilot", "Value: $5,000 USD", "Close date: 12 Jan 2027"],
    ],
    [
      proposal("PATCH", "/api/organizations/1", { website: "acme.example" }),
      "Edit organization Acme Ltd",
      ["Website: acme.com → acme.example"],
    ],
    [
      proposal("PATCH", "/api/contacts/2", { status: "customer" }),
      "Edit contact Ada Acmeson",
      ["Status: Lead → Customer"],
    ],
    [
      proposal("PATCH", "/api/deals/3", { stage: "negotiation" }),
      "Move deal Acme renewal",
      ["Stage: Proposal → Negotiation"],
    ],
    [
      proposal("PATCH", "/api/deals/3", { value: 15000, contact_id: 2 }),
      "Edit deal Acme renewal",
      ["Value: $12,500 USD → $15,000 USD", "Main contact: — → Ada Acmeson"],
    ],
    [
      proposal("POST", "/api/activities", {
        type: "call",
        contact_id: 2,
        description: "Talked pricing",
        follow_up_date: "2027-01-12",
      }),
      "Log a call on Ada Acmeson",
      [
        "Type: Call",
        "Contact: Ada Acmeson",
        "What happened: Talked pricing",
        "Follow-up date: 12 Jan 2027",
      ],
    ],
    [
      proposal("POST", "/api/activities", {
        type: "email",
        deal_id: 3,
        description: "Sent terms",
      }),
      "Log an email on Acme renewal",
      ["Type: Email", "Deal: Acme renewal", "What happened: Sent terms"],
    ],
    [
      proposal("PATCH", "/api/activities/4", { done: true }),
      "Mark follow-up done on Ada Acmeson",
      ["Done: No → Yes"],
    ],
    [
      proposal("PATCH", "/api/activities/4", { follow_up_date: "2027-02-01" }),
      "Edit call on Ada Acmeson",
      ["Follow-up date: 12 Jan 2027 → 1 Feb 2027"],
    ],
  ])("words %#: %s", async (p, title, lines) => {
    fakeApi(RECORDS);
    renderCard(p);
    expect(await linesOfCard()).toEqual(lines);
    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it("says Checking… and can't be confirmed while the records load", () => {
    fakeApi({ ...RECORDS, "GET /deals": new Promise(() => {}) });
    renderCard(proposal("PATCH", "/api/deals/3", { stage: "won" }));
    expect(screen.getByText("Checking…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
  });

  it("sends the request once, even clicked twice, then says Done with a link and refreshes", async () => {
    const user = userEvent.setup({ delay: null });
    const { calls } = fakeApi({
      ...RECORDS,
      "PATCH /deals/3": { ...DEAL, stage: "negotiation" },
    });
    renderCard(proposal("PATCH", "/api/deals/3", { stage: "negotiation" }));
    const confirm = await screen.findByRole("button", { name: "Confirm" });
    await user.dblClick(confirm);
    expect(await screen.findByText("Done")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open it" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
    const sent = calls.filter((c) => c.method === "PATCH");
    expect(sent).toEqual([
      { method: "PATCH", path: "/deals/3", body: { stage: "negotiation" } },
    ]);
    await waitFor(() =>
      expect(calls.filter((c) => c.path === "/deals")).toHaveLength(2),
    );
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
  });

  it("links a new record's page, and a logged activity's contact", async () => {
    const user = userEvent.setup({ delay: null });
    fakeApi({ ...RECORDS, "POST /activities": { ...CALL, id: 9 } });
    renderCard(
      proposal("POST", "/api/activities", {
        type: "call",
        contact_id: 2,
        description: "Talked pricing",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Confirm" }));
    expect(
      await screen.findByRole("link", { name: "Open it" }),
    ).toHaveAttribute("href", "/contacts/2");
  });

  it("sends nothing on Cancel", async () => {
    const user = userEvent.setup({ delay: null });
    const { calls } = fakeApi(RECORDS);
    renderCard(proposal("PATCH", "/api/deals/3", { stage: "lost" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(calls.filter((c) => c.method !== "GET")).toEqual([]);
  });

  it("says why the API refused it", async () => {
    const user = userEvent.setup({ delay: null });
    fakeApi({ ...RECORDS, "POST /activities": fail(422, "Contact not found") });
    renderCard(
      proposal("POST", "/api/activities", {
        type: "note",
        contact_id: 99,
        description: "x",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Confirm" }));
    expect(
      await screen.findByText("Couldn't save: Contact not found"),
    ).toBeInTheDocument();
  });

  it.each([
    proposal("DELETE", "/api/deals/3", {}),
    proposal("POST", "/api/deals/3/move", { stage: "lost" }),
    proposal("PATCH", "/api/users/1", { name: "x" }),
  ])("never offers a request off the list: %o", (p) => {
    const { calls } = fakeApi(RECORDS);
    renderCard(p);
    expect(
      screen.getByText("The Copilot can't make this change."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    expect(calls.filter((c) => c.method !== "GET")).toEqual([]);
  });

  it("keeps the words it was confirmed with when the record changes", async () => {
    const user = userEvent.setup({ delay: null });
    let deals = [DEAL];
    const { calls } = fakeApi({
      ...RECORDS,
      "GET /deals": () => deals,
      "PATCH /deals/3": () => {
        deals = [{ ...DEAL, stage: "negotiation" }];
        return deals[0];
      },
    });
    renderCard(proposal("PATCH", "/api/deals/3", { stage: "negotiation" }));
    await user.click(await screen.findByRole("button", { name: "Confirm" }));
    expect(await screen.findByText("Done")).toBeInTheDocument();
    await waitFor(() =>
      expect(calls.filter((c) => c.path === "/deals")).toHaveLength(2),
    );
    const lines = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(lines).toEqual(["Stage: Proposal → Negotiation"]);
  });

  it("still says Done when the record is deleted afterwards", async () => {
    const user = userEvent.setup({ delay: null });
    let deals = [DEAL];
    const { calls } = fakeApi({
      ...RECORDS,
      "GET /deals": () => deals,
      "PATCH /deals/3": () => {
        deals = [];
        return { ...DEAL, stage: "won" };
      },
    });
    renderCard(proposal("PATCH", "/api/deals/3", { stage: "won" }));
    await user.click(await screen.findByRole("button", { name: "Confirm" }));
    await waitFor(() =>
      expect(calls.filter((c) => c.path === "/deals")).toHaveLength(2),
    );
    expect(screen.getByText("Done")).toBeInTheDocument();
    expect(screen.queryByText(/Can't find/)).toBeNull();
  });

  it("can't be confirmed until the Copilot has finished the question", async () => {
    fakeApi(RECORDS);
    renderCard(proposal("PATCH", "/api/deals/3", { stage: "won" }), true);
    expect(
      await screen.findByRole("button", { name: "Confirm" }),
    ).toBeDisabled();
  });

  it("says when the record to change can't be found", async () => {
    fakeApi(RECORDS);
    renderCard(proposal("PATCH", "/api/deals/77", { stage: "won" }));
    expect(await screen.findByText(/Can't find deal 77/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
  });
});

describe("cards in the panel", () => {
  const MOVES = [3, 5, 6].map((id) =>
    proposal("PATCH", `/api/deals/${id}`, { stage: "won" }, `call_${id}`),
  );
  const KEPT: CopilotMessage[] = [
    { role: "user", content: "Mark all three won" },
    {
      role: "assistant",
      content: null,
      tool_calls: MOVES.map((m) => ({
        id: m.id,
        type: "function",
        function: { name: "propose_change", arguments: "{}" },
      })),
    },
    ...MOVES.map((m): CopilotMessage => ({
      role: "tool",
      tool_call_id: m.id,
      content: "waiting",
    })),
    { role: "assistant", content: "Confirm below." },
  ];

  function Open() {
    const { open, setOpen } = useCopilot();
    return open ? (
      <CopilotPanel />
    ) : (
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
    );
  }

  function renderPanel() {
    render(
      <ThemeProvider>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <CopilotProvider>
            <MemoryRouter>
              <Open />
            </MemoryRouter>
          </CopilotProvider>
        </QueryClientProvider>
      </ThemeProvider>,
    );
  }

  it("shows the request's change, whatever the answer says (concern 29)", async () => {
    const user = userEvent.setup({ delay: null });
    fakeApi({
      ...RECORDS,
      "GET /copilot": { ready: true, model: "m" },
      "POST /copilot": stream(
        { type: "proposal", ...MOVES[0], body: { stage: "lost" } },
        { type: "answer", text: "I'll mark Globex pilot as won." },
        { type: "done", messages: [] },
      ),
    });
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Open" }));
    const box = await screen.findByRole("textbox", { name: "Ask the Copilot" });
    await waitFor(() => expect(box).toBeEnabled());
    await user.type(box, "Win Globex{Enter}");
    expect(await screen.findByText("Move deal Acme renewal")).toBeVisible();
    expect(await linesOfCard()).toEqual(["Stage: Proposal → Lost"]);
  });

  it("drops the cards of a question that fails, so none can be confirmed", async () => {
    const user = userEvent.setup({ delay: null });
    const { calls } = fakeApi({
      ...RECORDS,
      "GET /copilot": { ready: true, model: "m" },
      "POST /copilot": stream(
        { type: "proposal", ...MOVES[0] },
        { type: "error", kind: "rate_limited" },
      ),
    });
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Open" }));
    const box = await screen.findByRole("textbox", { name: "Ask the Copilot" });
    await waitFor(() => expect(box).toBeEnabled());
    await user.type(box, "Win it{Enter}");
    expect(await screen.findByText(/this change was dropped/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    expect(box).toHaveValue("Win it");
    expect(calls.filter((c) => c.method === "PATCH")).toEqual([]);
  });

  it("gives each change its own card, settled on its own, and tells the model (R91)", async () => {
    const user = userEvent.setup({ delay: null });
    const deals = [3, 5, 6].map((id) => ({ ...DEAL, id, name: `Deal ${id}` }));
    const { calls } = fakeApi({
      ...RECORDS,
      "GET /deals": deals,
      "GET /copilot": { ready: true, model: "m" },
      "POST /copilot": stream(
        ...MOVES.map((m) => ({ type: "proposal", ...m })),
        { type: "answer", text: "Confirm below." },
        { type: "done", messages: KEPT },
      ),
      "PATCH /deals/3": { ...deals[0], stage: "won" },
    });
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Open" }));
    const box = await screen.findByRole("textbox", { name: "Ask the Copilot" });
    await waitFor(() => expect(box).toBeEnabled());
    await user.type(box, "Mark all three won{Enter}");
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Confirm" })).toHaveLength(
        3,
      ),
    );
    const cards = () =>
      screen.getAllByText(/^Move deal/).map((t) => t.parentElement!);
    await user.click(
      within(cards()[0]).getByRole("button", { name: "Confirm" }),
    );
    await user.click(
      within(cards()[1]).getByRole("button", { name: "Cancel" }),
    );
    expect(await within(cards()[0]).findByText("Done")).toBeInTheDocument();
    expect(within(cards()[1]).getByText("Cancelled")).toBeInTheDocument();
    expect(
      within(cards()[2]).getByRole("button", { name: "Confirm" }),
    ).toBeEnabled();
    expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(1);

    await user.type(box, "Thanks{Enter}");
    await waitFor(() =>
      expect(
        calls.filter((c) => c.path === "/copilot" && c.method === "POST"),
      ).toHaveLength(2),
    );
    const sent = calls.filter((c) => c.method === "POST").at(-1)!.body as {
      messages: CopilotMessage[];
    };
    const results = sent.messages
      .filter((m) => m.role === "tool")
      .map((m) => m.content);
    expect(results[0]).toMatch(/^Confirmed and saved/);
    expect(results[1]).toBe("Cancelled by the person. Nothing changed.");
    expect(results[2]).toBe("waiting");
  });
});
