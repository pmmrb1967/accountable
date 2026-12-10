import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Attribution } from "../components/Attribution";
import { Link, useNavigate, useParams } from "react-router";
import { useOrganization } from "../api/hooks";
import {
  LateTag,
  LoadError,
  Loading,
  Money,
  StageTag,
  StatusTag,
} from "../components/bits";
import { DeleteOrganization, type Target } from "../components/DeleteDialogs";
import { OrganizationEditor } from "../components/Editors";
import { RecordTimeline } from "../components/RecordTimeline";
import { boardTotals } from "../lib/deals";
import { websiteHost } from "./Organizations";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: org, error, isPending } = useOrganization(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<Target | null>(null);

  if (isPending) return <Loading />;
  if (error) return <LoadError error={error} />;
  const open = boardTotals(org.deals);

  return (
    <>
      <p className="crumbs">
        <Link to="/organizations">Organizations</Link>
      </p>
      <div className="record-head">
        <div>
          <h1 className="page-title">{org.name}</h1>
          <p className="page-sub">{org.industry ?? "No industry set"}</p>
        </div>
        <div className="figures" style={{ marginLeft: 32 }}>
          <div>
            <div className="figure-label">Open deals</div>
            <div className="figure-value">{open.count}</div>
          </div>
          <div>
            <div className="figure-label">Open value</div>
            <div className="figure-value">
              <Money value={open.value} />
            </div>
          </div>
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
            onClick={() => setDeleting({ id: org.id, name: org.name })}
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
              <dt>Website</dt>
              <dd>
                {org.website ? (
                  <a href={org.website} target="_blank" rel="noreferrer">
                    {websiteHost(org.website)}
                  </a>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
              <dt>Industry</dt>
              <dd>{org.industry ?? <span className="muted">None</span>}</dd>
              <dt>Notes</dt>
              <dd>{org.notes ?? <span className="muted">None</span>}</dd>
            </dl>
            <Attribution record={org} />
          </section>
          <section className="panel" aria-labelledby="contacts-title">
            <h2
              className="panel-title"
              id="contacts-title"
              style={{ marginBottom: 8 }}
            >
              Contacts
            </h2>
            <ul className="link-list">
              {org.contacts.length === 0 && (
                <li className="empty">No contacts yet.</li>
              )}
              {org.contacts.map((c) => (
                <li key={c.id}>
                  <span>
                    <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                    {c.job_title && (
                      <span className="muted"> · {c.job_title}</span>
                    )}
                  </span>
                  <StatusTag status={c.status} />
                </li>
              ))}
            </ul>
          </section>
          <section className="panel" aria-labelledby="deals-title">
            <h2
              className="panel-title"
              id="deals-title"
              style={{ marginBottom: 8 }}
            >
              Deals
            </h2>
            <ul className="link-list">
              {org.deals.length === 0 && (
                <li className="empty">No deals yet.</li>
              )}
              {org.deals.map((d) => (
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
          activities={org.timeline}
          subtitle="Activities on its contacts and deals, newest first. Log new ones from a contact or deal."
        />
      </div>

      <OrganizationEditor
        open={editing}
        record={org}
        onClose={() => setEditing(false)}
      />
      <DeleteOrganization
        target={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => navigate("/organizations")}
      />
    </>
  );
}
