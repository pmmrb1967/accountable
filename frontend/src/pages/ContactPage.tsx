import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Attribution } from "../components/Attribution";
import { Link, useNavigate, useParams } from "react-router";
import { useContact } from "../api/hooks";
import {
  LateTag,
  LoadError,
  Loading,
  Money,
  StageTag,
  StatusTag,
} from "../components/bits";
import { DeleteContact, type Target } from "../components/DeleteDialogs";
import { ContactEditor } from "../components/Editors";
import { RecordTimeline } from "../components/RecordTimeline";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: contact, error, isPending } = useContact(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<Target | null>(null);

  if (isPending) return <Loading />;
  if (error) return <LoadError error={error} />;

  return (
    <>
      <p className="crumbs">
        <Link to="/contacts">Contacts</Link>
      </p>
      <div className="record-head">
        <div>
          <h1 className="page-title">{contact.name}</h1>
          <p className="page-sub">
            {[contact.job_title, contact.organization_name]
              .filter(Boolean)
              .join(" at ") || "No organization"}{" "}
            · <StatusTag status={contact.status} />
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setEditing(true)}
          >
            <Pencil size={15} aria-hidden />
            Edit
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setDeleting({ id: contact.id, name: contact.name })}
          >
            <Trash2 size={15} aria-hidden />
            Delete
          </button>
        </div>
      </div>

      <div className="record-grid">
        <div className="record-side">
          <section className="panel" aria-labelledby="details-title">
            <h2
              className="panel-title"
              id="details-title"
              style={{ marginBottom: 14 }}
            >
              Details
            </h2>
            <dl className="details">
              <dt>Organization</dt>
              <dd>
                {contact.organization_id ? (
                  <Link to={`/organizations/${contact.organization_id}`}>
                    {contact.organization_name}
                  </Link>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
              <dt>Job title</dt>
              <dd>
                {contact.job_title ?? <span className="muted">None</span>}
              </dd>
              <dt>Email</dt>
              <dd>
                {contact.email ? (
                  <a href={`mailto:${contact.email}`}>{contact.email}</a>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
              <dt>Phone</dt>
              <dd className="num">
                {contact.phone ?? <span className="muted">None</span>}
              </dd>
            </dl>
            <Attribution record={contact} />
          </section>
          <section className="panel" aria-labelledby="deals-title">
            <h2 className="panel-title" id="deals-title">
              Deals
            </h2>
            <p className="panel-sub">Where they are the main contact</p>
            <ul className="link-list">
              {contact.deals.length === 0 && (
                <li className="empty">No deals yet.</li>
              )}
              {contact.deals.map((d) => (
                <li key={d.id}>
                  <span>
                    <Link to={`/deals/${d.id}`}>{d.name}</Link>
                    {d.is_late && <LateTag />}
                    <br />
                    <Money value={d.value} />
                  </span>
                  <StageTag stage={d.stage} />
                </li>
              ))}
            </ul>
          </section>
        </div>
        <RecordTimeline
          activities={contact.timeline}
          logOn={{ contact_id: contact.id }}
          hideContact
          subtitle="Everything that has happened with them, newest first."
        />
      </div>

      <ContactEditor
        open={editing}
        record={contact}
        onClose={() => setEditing(false)}
      />
      <DeleteContact
        target={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => navigate("/contacts")}
      />
    </>
  );
}
