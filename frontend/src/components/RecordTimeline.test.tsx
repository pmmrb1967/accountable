import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Activity } from "../api/types";
import { fail, fakeApi, renderPage } from "../test/render";
import { RecordTimeline } from "./RecordTimeline";
import { AUTHORED } from "../test/fixtures";

const CALL: Activity = {
  ...AUTHORED,
  id: 7,
  type: "call",
  contact_id: 2,
  contact_name: "Maya Singh",
  deal_id: null,
  deal_name: null,
  organization_name: "Acme",
  description: "Talked about pricing",
  occurred_at: "2026-11-20T10:00:00",
  follow_up_date: "2026-11-25",
  done: false,
  from_stage: null,
  to_stage: null,
};

function renderTimeline(logOn?: { contact_id: number }) {
  renderPage(
    <RecordTimeline
      activities={[CALL]}
      logOn={logOn}
      subtitle="Calls, emails and notes"
      hideContact
    />,
  );
}

describe("RecordTimeline", () => {
  it("shows the activities, without logging where it isn't offered", () => {
    fakeApi({});
    renderTimeline();
    expect(screen.getByRole("heading", { name: "Timeline" })).toBeVisible();
    expect(screen.getByText("Talked about pricing")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Log activity" }),
    ).not.toBeInTheDocument();
  });

  it("logs an activity on the record", async () => {
    const { calls } = fakeApi({
      "POST /activities": (body: unknown) => ({ ...CALL, ...(body as object) }),
    });
    const user = userEvent.setup({ delay: null });
    renderTimeline({ contact_id: 2 });
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    const panel = screen.getByRole("dialog", { name: "Log activity" });
    await user.type(
      within(panel).getByLabelText(/What happened/),
      "Sent the proposal",
    );
    await user.click(
      within(panel).getByRole("button", { name: "Log activity" }),
    );
    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: "POST",
        path: "/activities",
        body: expect.objectContaining({
          description: "Sent the proposal",
          contact_id: 2,
        }),
      }),
    );
  });

  it("cancels logging", async () => {
    fakeApi({});
    const user = userEvent.setup({ delay: null });
    renderTimeline({ contact_id: 2 });
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("edits an activity", async () => {
    const { calls } = fakeApi({
      "PATCH /activities/7": (body: unknown) => ({
        ...CALL,
        ...(body as object),
      }),
    });
    const user = userEvent.setup({ delay: null });
    renderTimeline({ contact_id: 2 });
    await user.click(screen.getByRole("button", { name: "Edit activity" }));
    const panel = screen.getByRole("dialog", { name: "Edit activity" });
    const description = within(panel).getByLabelText(/What happened/);
    expect(description).toHaveValue("Talked about pricing");
    await user.type(description, " and dates");
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: "PATCH",
        path: "/activities/7",
        body: expect.objectContaining({
          type: "call",
          description: "Talked about pricing and dates",
        }),
      }),
    );
  });

  it("marks a follow-up done", async () => {
    const { calls } = fakeApi({
      "PATCH /activities/7": { ...CALL, done: true },
    });
    const user = userEvent.setup({ delay: null });
    renderTimeline();
    await user.click(screen.getByRole("button", { name: "Mark done" }));
    expect(
      await screen.findByText("Follow-up marked done"),
    ).toBeInTheDocument();
    expect(calls).toContainEqual({
      method: "PATCH",
      path: "/activities/7",
      body: { done: true },
    });
  });

  it("says when marking done fails", async () => {
    fakeApi({ "PATCH /activities/7": fail(500, "Server error") });
    const user = userEvent.setup({ delay: null });
    renderTimeline();
    await user.click(screen.getByRole("button", { name: "Mark done" }));
    expect(
      await screen.findByText("Couldn't mark the follow-up done: Server error"),
    ).toBeInTheDocument();
  });

  it("deletes an activity after asking", async () => {
    const { calls } = fakeApi({ "DELETE /activities/7": undefined });
    const user = userEvent.setup({ delay: null });
    renderTimeline();
    await user.click(screen.getByRole("button", { name: "Delete activity" }));
    const dialog = screen.getByRole("alertdialog", {
      name: "Delete this activity?",
    });
    expect(dialog).toHaveTextContent(
      '"Talked about pricing" will be removed from every timeline it shows on.',
    );
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
    expect(calls).toContainEqual({
      method: "DELETE",
      path: "/activities/7",
      body: undefined,
    });
  });

  it("says when deleting fails", async () => {
    fakeApi({ "DELETE /activities/7": fail(500, "Server error") });
    const user = userEvent.setup({ delay: null });
    renderTimeline();
    await user.click(screen.getByRole("button", { name: "Delete activity" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(
      await screen.findByText("Couldn't delete the activity: Server error"),
    ).toBeInTheDocument();
  });

  it("keeps the activity when deleting is cancelled", async () => {
    const { calls } = fakeApi({});
    const user = userEvent.setup({ delay: null });
    renderTimeline();
    await user.click(screen.getByRole("button", { name: "Delete activity" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });
});
