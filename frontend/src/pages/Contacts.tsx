import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useContacts } from "../api/hooks";
import type { Contact, ContactStatus } from "../api/types";
import { LoadError, Loading, StatusTag } from "../components/bits";
import { DataTable } from "../components/DataTable";
import { DeleteContact, type Target } from "../components/DeleteDialogs";
import { ContactEditor } from "../components/Editors";
import { plural } from "../lib/impact";
import { STATUSES, statusInfo } from "../lib/stages";

const STATUS_ORDER: ContactStatus[] = ["lead", "qualified", "customer"];

const columns: ColumnDef<Contact>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <Link className="cell-link" to={`/contacts/${row.original.id}`}>
        {row.original.name}
      </Link>
    ),
  },
  {
    id: "status",
    accessorFn: (c) => statusInfo(c.status).label,
    header: "Status",
    cell: ({ row }) => <StatusTag status={row.original.status} />,
    sortingFn: (a, b) =>
      STATUS_ORDER.indexOf(a.original.status) -
      STATUS_ORDER.indexOf(b.original.status),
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
    accessorKey: "job_title",
    header: "Job title",
    cell: ({ getValue }) => getValue() ?? "",
  },
  {
    accessorKey: "email",
    header: "Email",
    cell: ({ getValue }) => getValue() ?? "",
  },
  {
    accessorKey: "phone",
    header: "Phone",
    cell: ({ getValue }) => (
      <span className="num">{(getValue() as string) ?? ""}</span>
    ),
  },
];

export function Contacts() {
  const { data, error, isPending } = useContacts();
  const [params, setParams] = useSearchParams();
  // An unknown status in the address shows everyone, as All does.
  const asked = params.get("status");
  const status = STATUSES.some((s) => s.key === asked)
    ? (asked as ContactStatus)
    : null;
  const [editing, setEditing] = useState<Contact | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Target | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const x of data ?? []) c[x.status] = (c[x.status] ?? 0) + 1;
    return c;
  }, [data]);
  const shown = useMemo(
    () => (data ?? []).filter((c) => !status || c.status === status),
    [data, status],
  );

  const filter = (
    <div className="segmented" role="group" aria-label="Filter by status">
      <button
        type="button"
        aria-pressed={status === null}
        onClick={() => setParams({})}
      >
        All <span className="count">{data?.length ?? 0}</span>
      </button>
      {STATUSES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={status === s.key}
          onClick={() => setParams({ status: s.key })}
        >
          {s.label === "Lead"
            ? "Leads"
            : s.label === "Customer"
              ? "Customers"
              : s.label}
          <span className="count">{counts[s.key] ?? 0}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Contacts</h1>
          <p className="page-sub">
            {data
              ? `${plural(data.length, "person", "people")} we deal with, from leads to customers`
              : " "}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAdding(true)}
        >
          <Plus size={16} aria-hidden />
          Add contact
        </button>
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} />
      ) : (
        <DataTable
          data={shown}
          columns={columns}
          noun="contacts"
          rowLabel={(c) => c.name}
          onEdit={setEditing}
          onDelete={setDeleting}
          toolbar={filter}
          emptyMessage={
            status
              ? `No contacts with the ${statusInfo(status).label} status.`
              : undefined
          }
        />
      )}
      <ContactEditor
        open={adding || editing !== null}
        record={editing}
        onClose={() => (setAdding(false), setEditing(null))}
      />
      <DeleteContact target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
