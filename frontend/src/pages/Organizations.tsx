import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useOrganizations } from "../api/hooks";
import type { OrganizationRow } from "../api/types";
import { LoadError, Loading, Money } from "../components/bits";
import { DataTable } from "../components/DataTable";
import { DeleteOrganization, type Target } from "../components/DeleteDialogs";
import { OrganizationEditor } from "../components/Editors";
import { plural } from "../lib/impact";

export function websiteHost(url: string | null): string {
  if (!url) return "";
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

const columns: ColumnDef<OrganizationRow>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <Link className="cell-link" to={`/organizations/${row.original.id}`}>
        {row.original.name}
      </Link>
    ),
  },
  {
    accessorKey: "industry",
    header: "Industry",
    cell: ({ getValue }) => getValue() ?? "",
  },
  {
    accessorKey: "website",
    header: "Website",
    cell: ({ getValue }) => {
      const url = getValue() as string | null;
      return url ? (
        <a className="cell-sub" href={url} target="_blank" rel="noreferrer">
          {websiteHost(url)}
        </a>
      ) : null;
    },
  },
  {
    accessorKey: "contact_count",
    header: "Contacts",
    meta: { className: "num" },
  },
  {
    accessorKey: "open_deal_count",
    header: "Open deals",
    meta: { className: "num" },
  },
  {
    accessorKey: "open_value",
    header: "Open value",
    meta: { className: "num" },
    cell: ({ getValue }) => <Money value={getValue() as number} />,
  },
];

export function Organizations() {
  const { data, error, isPending } = useOrganizations();
  const [editing, setEditing] = useState<OrganizationRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Target | null>(null);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Organizations</h1>
          <p className="page-sub">
            {data
              ? `${plural(data.length, "organization")} we do business with`
              : " "}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAdding(true)}
        >
          <Plus size={16} aria-hidden />
          Add organization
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
          noun="organizations"
          rowLabel={(o) => o.name}
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      )}
      <OrganizationEditor
        open={adding || editing !== null}
        record={editing}
        onClose={() => (setAdding(false), setEditing(null))}
      />
      <DeleteOrganization target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
