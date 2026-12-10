import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { DataTable } from "./DataTable";

interface Row {
  id: number;
  name: string;
  city: string;
  value: number;
}

const rows: Row[] = [
  { id: 1, name: "Bluepeak", city: "Denver", value: 300 },
  { id: 2, name: "acme", city: "Austin", value: 100 },
  { id: 3, name: "Corliss", city: "Boston", value: 200 },
];

const columns: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "city", header: "City" },
  { accessorKey: "value", header: "Value" },
];

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);
}

function setup(extra: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <DataTable
      data={rows}
      columns={columns}
      noun="organizations"
      rowLabel={(r) => r.name}
      onEdit={onEdit}
      onDelete={onDelete}
      {...extra}
    />,
  );
  return { onEdit, onDelete, user: userEvent.setup({ delay: null }) };
}

describe("DataTable", () => {
  it("filters rows as you type, ignoring case, across columns", async () => {
    const { user } = setup();
    await user.type(screen.getByRole("searchbox"), "ACM");
    expect(names()).toEqual(["acme"]);
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "boston");
    expect(names()).toEqual(["Corliss"]);
  });

  it("says plainly when nothing matches", async () => {
    const { user } = setup();
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(
      screen.getByText('No organizations match "zzz"'),
    ).toBeInTheDocument();
  });

  it("sorts ascending, then descending, then clears", async () => {
    const { user } = setup();
    const heading = screen.getByRole("button", { name: /Value/ });
    await user.click(heading);
    expect(names()).toEqual(["acme", "Corliss", "Bluepeak"]);
    await user.click(heading);
    expect(names()).toEqual(["Bluepeak", "Corliss", "acme"]);
    await user.click(heading);
    expect(names()).toEqual(["Bluepeak", "acme", "Corliss"]);
  });

  it("sorts text without regard to case", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /Name/ }));
    expect(names()).toEqual(["acme", "Bluepeak", "Corliss"]);
  });

  it("shows the current sort on the heading", async () => {
    const { user } = setup();
    const th = screen.getByRole("columnheader", { name: /City/ });
    expect(th).toHaveAttribute("aria-sort", "none");
    await user.click(within(th).getByRole("button"));
    expect(th).toHaveAttribute("aria-sort", "ascending");
  });

  it("has edit and delete on each row", async () => {
    const { user, onEdit, onDelete } = setup();
    await user.click(screen.getByRole("button", { name: "Edit Corliss" }));
    expect(onEdit).toHaveBeenCalledWith(rows[2]);
    await user.click(screen.getByRole("button", { name: "Delete acme" }));
    expect(onDelete).toHaveBeenCalledWith(rows[1]);
  });
});
