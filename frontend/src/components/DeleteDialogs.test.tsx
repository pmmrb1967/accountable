import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fail, fakeApi, renderPage } from "../test/render";
import {
  DeleteContact,
  DeleteDeal,
  DeleteOrganization,
  type Target,
} from "./DeleteDialogs";

// Toasts outlive a test; clear them so the next test sees only its own.
type Dialog = typeof DeleteOrganization;

/** Opens the dialog for `target`, closing it as the screens do. */
function Harness({
  Dialog,
  target,
  onDeleted,
}: {
  Dialog: Dialog;
  target: Target;
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState<Target | null>(target);
  return (
    <Dialog target={open} onClose={() => setOpen(null)} onDeleted={onDeleted} />
  );
}

describe.each([
  {
    kind: "organization",
    Dialog: DeleteOrganization,
    path: "/organizations/1",
    impact: { contacts: 2, deals: 1 },
    text: "Its 2 contacts and 1 deal will be kept, with no organization.",
  },
  {
    kind: "contact",
    Dialog: DeleteContact,
    path: "/contacts/1",
    impact: { activities: 3, activities_on_deals: 0, deals: 0 },
    text: "3 activities will be deleted.",
  },
  {
    kind: "deal",
    Dialog: DeleteDeal,
    path: "/deals/1",
    impact: { activities: 1 },
    text: "Its 1 activity will be deleted, including stage changes.",
  },
])("Delete $kind", ({ Dialog, path, impact, text }) => {
  const target = { id: 1, name: "Acme" };

  it("says what happens to linked records, then deletes", async () => {
    const onDeleted = vi.fn();
    const { calls } = fakeApi({
      [`GET ${path}/delete-impact`]: impact,
      [`DELETE ${path}`]: undefined,
    });
    const user = userEvent.setup({ delay: null });
    renderPage(
      <Harness Dialog={Dialog} target={target} onDeleted={onDeleted} />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Delete Acme?" });
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted Acme")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onDeleted).toHaveBeenCalled();
    expect(calls).toContainEqual({
      method: "DELETE",
      path,
      body: undefined,
    });
  });

  it("says when the delete fails", async () => {
    fakeApi({
      [`GET ${path}/delete-impact`]: impact,
      [`DELETE ${path}`]: fail(409, "Still in use"),
    });
    const user = userEvent.setup({ delay: null });
    renderPage(<Harness Dialog={Dialog} target={target} />);
    await screen.findByText(text);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(
      await screen.findByText("Couldn't delete Acme: Still in use"),
    ).toBeInTheDocument();
  });

  it("can be cancelled without deleting", async () => {
    const { calls } = fakeApi({ [`GET ${path}/delete-impact`]: impact });
    const user = userEvent.setup({ delay: null });
    renderPage(<Harness Dialog={Dialog} target={target} />);
    await screen.findByText(text);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
  });
});
