import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SidePanel } from "./SidePanel";

describe("SidePanel", () => {
  it("shows its title and content while open", () => {
    render(
      <SidePanel open title="Add deal" onClose={() => {}}>
        <p>The form</p>
      </SidePanel>,
    );
    const panel = screen.getByRole("dialog", { name: "Add deal" });
    expect(panel).toHaveTextContent("The form");
  });

  it("shows nothing while closed", () => {
    render(
      <SidePanel open={false} title="Add deal" onClose={() => {}}>
        <p>The form</p>
      </SidePanel>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes from its close button or with Escape", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(
      <SidePanel open title="Add deal" onClose={onClose}>
        <p>The form</p>
      </SidePanel>,
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
