import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Attribution } from "../components/Attribution";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { useDeal, useUpdateDeal } from "../api/hooks";
import {
  LateTag,
  LoadError,
  Loading,
  Money,
  StageTag,
} from "../components/bits";
import { DeleteDeal, type Target } from "../components/DeleteDialogs";
import { DealEditor } from "../components/Editors";
import { RecordTimeline } from "../components/RecordTimeline";
import { formatDate } from "../lib/dates";
import { STAGES, isOpen, stageLabel } from "../lib/stages";

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: deal, error, isPending } = useDeal(id);
  const update = useUpdateDeal();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<Target | null>(null);

  if (isPending) return <Loading />;
  if (error) return <LoadError error={error} />;

  return (
    <>
      <p className="crumbs">
        <Link to="/deals">Deals</Link>
      </p>
      <div className="record-head">
        <div>
          <h1 className="page-title">{deal.name}</h1>
          <p className="page-sub">
            {deal.organization_name ?? "No organization"} ·{" "}
            <StageTag stage={deal.stage} />
            {deal.is_late && <LateTag />}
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
            onClick={() => setDeleting({ id: deal.id, name: deal.name })}
          >
            <Trash2 size={15} aria-hidden />
            Delete
          </button>
        </div>
      </div>

      <section
        className="panel"
        style={{ marginBottom: 20 }}
        aria-label="Stage"
      >
        <div className="stage-track" role="group" aria-label="Change stage">
          {STAGES.map((s) => {
            const current = s.key === deal.stage;
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={current}
                style={
                  current
                    ? { background: s.color, color: s.onColor }
                    : undefined
                }
                disabled={update.isPending}
                onClick={() =>
                  !current &&
                  update.mutate(
                    { id: deal.id, stage: s.key },
                    {
                      onSuccess: () =>
                        toast.success(`Moved to ${stageLabel(s.key)}`),
                      onError: (e) =>
                        toast.error(
                          `Couldn't move to ${stageLabel(s.key)}: ${e.message}`,
                        ),
                    },
                  )
                }
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </section>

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
              <dt>Value</dt>
              <dd>
                <Money value={deal.value} />
              </dd>
              <dt>Probability</dt>
              <dd className="num">{deal.probability}%</dd>
              <dt>Expected revenue</dt>
              <dd>
                <Money value={deal.expected_revenue} />
              </dd>
              <dt>{isOpen(deal.stage) ? "Expected close" : "Closed"}</dt>
              <dd
                className="num"
                style={
                  deal.is_late ? { color: "var(--raspberry-text)" } : undefined
                }
              >
                {formatDate(deal.close_date)}
              </dd>
              <dt>Organization</dt>
              <dd>
                {deal.organization_id ? (
                  <Link to={`/organizations/${deal.organization_id}`}>
                    {deal.organization_name}
                  </Link>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
              <dt>Main contact</dt>
              <dd>
                {deal.contact_id ? (
                  <Link to={`/contacts/${deal.contact_id}`}>
                    {deal.contact_name}
                  </Link>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
            </dl>
            <Attribution record={deal} />
          </section>
        </div>
        <RecordTimeline
          activities={deal.timeline}
          logOn={{ deal_id: deal.id }}
          hideDeal
          subtitle={
            deal.contact_name
              ? `Activities logged here also show on ${deal.contact_name}'s timeline.`
              : "Notes, calls, emails and changes of stage, newest first."
          }
        />
      </div>

      <DealEditor
        open={editing}
        record={deal}
        onClose={() => setEditing(false)}
      />
      <DeleteDeal
        target={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => navigate("/deals")}
      />
    </>
  );
}
