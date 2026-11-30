import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import {
  LateTag,
  LoadError,
  Loading,
  Money,
  StageTag,
} from "../components/bits";
import { DataTable } from "../components/DataTable";
import { DealEditor } from "../components/Editors";
import { DeleteDeal, type Target } from "../components/DeleteDialogs";
import { formatDate } from "../lib/dates";
import { plural } from "../lib/impact";
import { STAGES, stageLabel } from "../lib/stages";

const STAGE_ORDER = STAGES.map((s) => s.key);

const columns: ColumnDef<Deal>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <Link className="cell-link" to={`/deals/${row.original.id}`}>
        {row.original.name}
      </Link>
    ),
  },
  {
    accessorKey: "organization_name",
    header: "Organization",
    cell: ({ row }) =>
      row.original.organization_id ? (
        <Link to={`/organizations/${row.original.organization_id}`}>
          {row.original.organization_name}
        </Link>
      ) : (
        <span className="cell-sub">None</span>
      ),
  },
  {
    accessorKey: "contact_name",
    header: "Main contact",
    cell: ({ row }) =>
      row.original.contact_id ? (
        <Link to={`/contacts/${row.original.contact_id}`}>
          {row.original.contact_name}
        </Link>
      ) : (
        <span className="cell-sub">None</span>
      ),
  },
  {
    id: "stage",
    accessorFn: (d) => stageLabel(d.stage),
    header: "Stage",
    cell: ({ row }) => <StageTag stage={row.original.stage} />,
    sortingFn: (a, b) =>
      STAGE_ORDER.indexOf(a.original.stage) -
      STAGE_ORDER.indexOf(b.original.stage),
  },
  {
    accessorKey: "value",
    header: "Value",
    meta: { className: "num" },
    cell: ({ getValue }) => <Money value={getValue() as number} />,
  },
  {
    accessorKey: "probability",
    header: "Probability",
    meta: { className: "num" },
    cell: ({ getValue }) => `${getValue()}%`,
  },
  {
    accessorKey: "expected_revenue",
    header: "Expected revenue",
    meta: { className: "num" },
    cell: ({ getValue }) => <Money value={getValue() as number} />,
  },
  {
    accessorKey: "close_date",
    header: "Close date",
    cell: ({ row }) => (
      <span className="close-date num">
        {formatDate(row.original.close_date)}
        {row.original.is_late && <LateTag />}
      </span>
    ),
  },
];

export function Deals() {
  const { data, error, isPending } = useDeals();
  const [editing, setEditing] = useState<Deal | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Target | null>(null);
  const late = data?.filter((d) => d.is_late).length ?? 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Deals</h1>
          <p className="page-sub">
            {data
              ? `${plural(data.length, "deal")}${late ? `, ${late} running late` : ""}`
              : " "}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAdding(true)}
        >
          <Plus size={16} aria-hidden />
          Add deal
        </button>
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} />
      ) : (
        <DataTable
          data={data}
          columns={columns}
          noun="deals"
          rowLabel={(d) => d.name}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowClassName={(d) => (d.is_late ? "is-late" : undefined)}
        />
      )}
      <DealEditor
        open={adding || editing !== null}
        record={editing}
        onClose={() => (setAdding(false), setEditing(null))}
      />
      <DeleteDeal target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
