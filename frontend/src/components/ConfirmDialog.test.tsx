import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("names the record and lists what will happen", () => {
    render(
      <ConfirmDialog
        open
        title="Delete Acme?"
        lines={[
          "Its 3 contacts and 1 deal will be kept, with no organization.",
        ]}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Delete Acme?" });
    expect(dialog).toHaveTextContent(
      "Its 3 contacts and 1 deal will be kept, with no organization.",
    );
  });

  it("confirms or cancels", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(
      <ConfirmDialog
        open
        title="Delete Acme?"
        lines={[]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("waits for the impact counts before allowing delete", () => {
    render(
      <ConfirmDialog
        open
        title="Delete Acme?"
        lines={null}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(screen.getByText("Checking linked records…")).toBeInTheDocument();
  });

  it("can't be confirmed twice while busy, and can use its own label", () => {
    render(
      <ConfirmDialog
        open
        title="Remove Acme?"
        lines={[]}
        confirmLabel="Remove"
        busy
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
  });

  it("cancels with Escape", async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(
      <ConfirmDialog
        open
        title="Delete Acme?"
        lines={[]}
        onConfirm={() => {}}
        onCancel={onCancel}
      />,
    );
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalled();
  });
});
