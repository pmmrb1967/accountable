import {
  ArrowRight,
  FileText,
  Mail,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { Link } from "react-router";
import type { Activity, ActivityType } from "../api/types";
import { formatDue, formatWhen } from "../lib/dates";
import "../styles/attribution.css";

const ICONS: Record<ActivityType, typeof Phone> = {
  note: FileText,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
};

const TYPE_LABELS: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};

interface Props {
  activities: Activity[];
  today: string;
  onMarkDone: (a: Activity) => void;
  onEdit: (a: Activity) => void;
  onDelete: (a: Activity) => void;
  /** Hide the link to the record whose page this is. */
  hideContact?: boolean;
  hideDeal?: boolean;
}

/** Everything that happened on a record, as given (newest first from the API) (R27). */
export function Timeline({
  activities,
  today,
  onMarkDone,
  onEdit,
  onDelete,
  hideContact,
  hideDeal,
}: Props) {
  if (activities.length === 0)
    return <p className="empty-state">Nothing logged yet.</p>;
  return (
    <ul className="timeline">
      {activities.map((a) => {
        const Icon = ICONS[a.type];
        const isStage = a.type === "stage_change";
        const overdue =
          a.follow_up_date !== null && !a.done && a.follow_up_date < today;
        const links = [
          !hideDeal && a.deal_id !== null ? (
            <Link key="deal" to={`/deals/${a.deal_id}`}>
              {a.deal_name}
            </Link>
          ) : null,
          !hideContact && a.contact_id !== null ? (
            <Link key="contact" to={`/contacts/${a.contact_id}`}>
              {a.contact_name}
            </Link>
          ) : null,
        ].filter(Boolean);
        return (
          <li key={a.id} className={`tl-item${isStage ? " stage" : ""}`}>
            <span className="tl-icon" aria-hidden>
              <Icon size={15} aria-hidden />
            </span>
            <div>
              <p className="tl-text">{a.description}</p>
              <p className="tl-meta">
                <span className="tl-type">{TYPE_LABELS[a.type]}</span>
                {" · "}
                <span className="tl-author">{a.created_by_name}</span>
                {" · "}
                {formatWhen(a.occurred_at, today)}
                {links.length > 0 && " · "}
                {links.map((l, i) => (
                  <span key={i}>
                    {i > 0 && ", "}
                    {l}
                  </span>
                ))}
              </p>
              {a.follow_up_date && (
                <span
                  className={`tl-follow${a.done ? " done" : overdue ? " overdue" : ""}`}
                >
                  Follow up {formatDue(a.follow_up_date, today)}
                  {overdue && " (overdue)"}
                  {!a.done && (
                    <button
                      type="button"
                      className="btn btn-small btn-secondary"
                      onClick={() => onMarkDone(a)}
                    >
                      Mark done
                    </button>
                  )}
                </span>
              )}
            </div>
            {!isStage && (
              <div className="tl-actions">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Edit activity"
                  onClick={() => onEdit(a)}
                >
                  <Pencil size={15} aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label="Delete activity"
                  onClick={() => onDelete(a)}
                >
                  <Trash2 size={15} aria-hidden />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
