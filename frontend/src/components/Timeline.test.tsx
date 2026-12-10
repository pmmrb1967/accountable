import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { Activity } from "../api/types";
import { ActivityForm } from "./ActivityForm";
import { Timeline } from "./Timeline";
import { AUTHORED } from "../test/fixtures";

const today = "2026-11-27";

function activity(id: number, extra: Partial<Activity> = {}): Activity {
  return {
    ...AUTHORED,
    id,
    type: "call",
    contact_id: 1,
    contact_name: "Marcus Lee",
    deal_id: 2,
    deal_name: "Contract renewal",
    organization_name: "Atlas Freight",
    description: `Activity ${id}`,
    occurred_at: "2026-11-27T09:30:00",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    ...extra,
  };
}

function renderTimeline(items: Activity[], handlers = {}) {
  const props = {
    onMarkDone: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    ...handlers,
  };
  render(
    <MemoryRouter>
      <Timeline activities={items} today={today} {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe("Timeline", () => {
  it("lists entries in the order given, with when they happened", () => {
    renderTimeline([
      activity(2, { description: "Newer" }),
      activity(1, { description: "Older", occurred_at: "2026-11-25T11:40:00" }),
    ]);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Newer");
    expect(items[0]).toHaveTextContent("Today, 09:30");
    expect(items[1]).toHaveTextContent("25 Nov 2026, 11:40");
  });

  it("says the type, who added it and when (R81)", () => {
    renderTimeline([
      activity(1, { occurred_at: "2026-12-03T14:30:00" }),
      activity(2, {
        type: "stage_change",
        description: "Moved from New to Qualified",
        created_by_name: "Alex Chen",
      }),
      activity(3, { type: "note", created_by_name: "Sample data" }),
    ]);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Call · Sam Rivera · 3 Dec 2026, 14:30");
    expect(items[1]).toHaveTextContent("Stage change · Alex Chen · Today");
    expect(items[2]).toHaveTextContent("Note · Sample data · Today");
  });

  it("says so when empty", () => {
    renderTimeline([]);
    expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
  });

  it("shows a follow-up with Mark done, marked overdue when past", async () => {
    const { onMarkDone } = renderTimeline([
      activity(1, { follow_up_date: "2026-11-20" }),
    ]);
    const item = screen.getByRole("listitem");
    expect(within(item).getByText(/Follow up 20 Nov/)).toHaveClass("overdue");
    await userEvent
      .setup()
      .click(within(item).getByRole("button", { name: "Mark done" }));
    expect(onMarkDone).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it("shows a finished follow-up as done", () => {
    renderTimeline([activity(1, { follow_up_date: "2026-11-20", done: true })]);
    expect(screen.queryByRole("button", { name: "Mark done" })).toBeNull();
    expect(screen.getByText(/Follow up 20 Nov/)).toHaveClass("done");
  });

  it("lets user activities be edited and deleted but not stage changes", async () => {
    const { onEdit, onDelete } = renderTimeline([
      activity(1, {
        type: "stage_change",
        description: "Moved from Proposal to Negotiation",
        contact_id: null,
      }),
      activity(2, { description: "A call" }),
    ]);
    const [stage, call] = screen.getAllByRole("listitem");
    expect(
      within(stage).queryByRole("button", { name: /Edit|Delete/ }),
    ).toBeNull();
    const user = userEvent.setup({ delay: null });
    await user.click(
      within(call).getByRole("button", { name: "Edit activity" }),
    );
    await user.click(
      within(call).getByRole("button", { name: "Delete activity" }),
    );
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });

  it("links each entry to the records it is on", () => {
    renderTimeline([activity(1)]);
    expect(
      screen.getByRole("link", { name: "Contract renewal" }),
    ).toHaveAttribute("href", "/deals/2");
    expect(screen.getByRole("link", { name: "Marcus Lee" })).toHaveAttribute(
      "href",
      "/contacts/1",
    );
  });
});

describe("ActivityForm", () => {
  it("needs a description and defaults to a note now", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    render(<ActivityForm onSubmit={onSubmit} onCancel={() => {}} />);
    expect(screen.getByRole("button", { name: "Note" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Say what happened")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("logs a call with a follow-up date", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup({ delay: null });
    render(<ActivityForm onSubmit={onSubmit} onCancel={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Call" }));
    await user.type(
      screen.getByLabelText(/What happened/),
      "Agreed next steps",
    );
    await user.type(screen.getByLabelText(/Follow-up date/), "2026-12-02");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "call",
        description: "Agreed next steps",
        follow_up_date: "2026-12-02",
      }),
    );
    expect(onSubmit.mock.calls[0][0].occurred_at).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
    );
  });
});
