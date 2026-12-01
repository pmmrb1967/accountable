import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Combobox, type Option } from "./Combobox";

// jsdom lacks the layout APIs the popover and the list rely on.
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView ??= () => {};
});

const ORGANIZATIONS: Option[] = [
  { value: 1, label: "Acme", hint: "Retail" },
  { value: 2, label: "Globex", hint: null },
  { value: 3, label: "Initech", hint: "Software" },
];

function Picker({
  initial = null,
  onChange = () => {},
}: {
  initial?: number | null;
  onChange?: (v: number | null) => void;
}) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <Combobox
      value={value}
      options={ORGANIZATIONS}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
      placeholder="Search organizations"
      noneLabel="No organization"
    />
  );
}

describe("Combobox", () => {
  it("shows the chosen option, or the none label", () => {
    const { unmount } = render(<Picker initial={3} />);
    expect(screen.getByRole("combobox")).toHaveTextContent("Initech");
    unmount();
    render(<Picker />);
    expect(screen.getByRole("combobox")).toHaveTextContent("No organization");
  });

  it("lists the options with their hints and picks one", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Picker onChange={onChange} />);
    await user.click(screen.getByRole("combobox"));
    expect(screen.getByRole("option", { name: /Acme/ })).toHaveTextContent(
      "Acme · Retail",
    );
    await user.click(screen.getByRole("option", { name: "Globex" }));
    expect(onChange).toHaveBeenCalledWith(2);
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { expanded: false })).toHaveTextContent(
      "Globex",
    );
  });

  it("narrows the options as you type", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(screen.getByRole("combobox"));
    await user.type(
      screen.getByPlaceholderText("Search organizations"),
      "soft",
    );
    expect(screen.getByRole("option", { name: /Initech/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Acme/ }),
    ).not.toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(screen.getByRole("combobox"));
    await user.type(screen.getByPlaceholderText("Search organizations"), "zzz");
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("can clear the choice", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Picker initial={1} onChange={onChange} />);
    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "No organization" }));
    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByRole("combobox")).toHaveTextContent("No organization");
  });
});
