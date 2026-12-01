import {
  type ColumnDef,
  type FilterFn,
  type SortingFn,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { type ReactNode, useState } from "react";

interface Props<T> {
  data: T[];
  columns: ColumnDef<T, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Plural name used in messages, such as "deals". */
  noun: string;
  rowLabel: (row: T) => string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Extra controls beside the search box, such as a status filter. */
  toolbar?: ReactNode;
  rowClassName?: (row: T) => string | undefined;
  emptyMessage?: string;
}

/** Text search across every column's value, ignoring case (R13). */
const matchesAnyColumn: FilterFn<unknown> = (row, _columnId, value: string) => {
  const needle = value.trim().toLowerCase();
  if (!needle) return true;
  return row.getAllCells().some((cell) =>
    String(cell.getValue() ?? "")
      .toLowerCase()
      .includes(needle),
  );
};

/** Text sorts ignore case; numbers sort as numbers; empty values go last. */
const naturalSort: SortingFn<unknown> = (a, b, columnId) => {
  const x = a.getValue(columnId);
  const y = b.getValue(columnId);
  if (x == null || x === "") return y == null || y === "" ? 0 : 1;
  if (y == null || y === "") return -1;
  if (typeof x === "number" && typeof y === "number") return x - y;
  return String(x).localeCompare(String(y), "en", {
    sensitivity: "base",
    numeric: true,
  });
};

export function DataTable<T>({
  data,
  columns,
  noun,
  rowLabel,
  onEdit,
  onDelete,
  toolbar,
  rowClassName,
  emptyMessage,
}: Props<T>) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useReactTable({
    data,
    columns,
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    globalFilterFn: matchesAnyColumn as FilterFn<T>,
    defaultColumn: {
      sortingFn: naturalSort as SortingFn<T>,
      sortUndefined: "last",
    },
    sortDescFirst: false, // first click sorts ascending (R14)
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = table.getRowModel().rows;

  return (
    <div className="panel table-panel">
      <div className="table-toolbar">
        <label className="search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            placeholder={`Search ${noun}`}
            aria-label={`Search ${noun}`}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
          />
        </label>
        {toolbar}
      </div>
      <table className="table">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const canSort = header.column.getCanSort();
                return (
                  <th
                    key={header.id}
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : "none"
                    }
                    className={
                      (
                        header.column.columnDef.meta as
                          { className?: string } | undefined
                      )?.className
                    }
                  >
                    {canSort ? (
                      <button
                        type="button"
                        className="sort"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        {sorted === "asc" ? (
                          <ArrowUp size={14} aria-hidden />
                        ) : sorted === "desc" ? (
                          <ArrowDown size={14} aria-hidden />
                        ) : (
                          <ArrowUpDown
                            size={14}
                            aria-hidden
                            className="sort-idle"
                          />
                        )}
                      </button>
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )
                    )}
                  </th>
                );
              })}
              <th className="actions-col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={rowClassName?.(row.original)}>
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  className={
                    (
                      cell.column.columnDef.meta as
                        { className?: string } | undefined
                    )?.className
                  }
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
              <td className="actions-col">
                <div className="row-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit ${rowLabel(row.original)}`}
                    title="Edit"
                    onClick={() => onEdit(row.original)}
                  >
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete ${rowLabel(row.original)}`}
                    title="Delete"
                    onClick={() => onDelete(row.original)}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <p className="table-empty">
          {globalFilter.trim()
            ? `No ${noun} match "${globalFilter.trim()}"`
            : (emptyMessage ?? `No ${noun} yet.`)}
        </p>
      )}
    </div>
  );
}
