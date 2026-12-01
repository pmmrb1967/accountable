import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  useCreateActivity,
  useDeleteActivity,
  useUpdateActivity,
} from "../api/hooks";
import type { Activity } from "../api/types";
import { todayISO } from "../lib/dates";
import { ActivityForm } from "./ActivityForm";
import { ConfirmDialog } from "./ConfirmDialog";
import { SidePanel } from "./SidePanel";
import { Timeline } from "./Timeline";

interface Props {
  activities: Activity[];
  /** Where new activities are logged; leave out where logging isn't offered. */
  logOn?: { contact_id?: number; deal_id?: number };
  subtitle: string;
  hideContact?: boolean;
  hideDeal?: boolean;
}

/** The timeline panel on a record page, with log, edit, delete and mark done (R25–R28). */
export function RecordTimeline({
  activities,
  logOn,
  subtitle,
  hideContact,
  hideDeal,
}: Props) {
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const create = useCreateActivity();
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const today = todayISO();

  return (
    <section className="panel" aria-labelledby="timeline-title">
      <div className="panel-head">
        <div>
          <h2 className="panel-title" id="timeline-title">
            Timeline
          </h2>
          <p className="panel-sub">{subtitle}</p>
        </div>
        {logOn && (
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => setLogging(true)}
          >
            <Plus size={15} aria-hidden />
            Log activity
          </button>
        )}
      </div>
      <Timeline
        activities={activities}
        today={today}
        hideContact={hideContact}
        hideDeal={hideDeal}
        onEdit={setEditing}
        onDelete={setDeleting}
        onMarkDone={(a) =>
          update.mutate(
            { id: a.id, done: true },
            {
              onSuccess: () => toast.success("Follow-up marked done"),
              onError: (e) =>
                toast.error(`Couldn't mark the follow-up done: ${e.message}`),
            },
          )
        }
      />
      <SidePanel
        open={logging || editing !== null}
        title={editing ? "Edit activity" : "Log activity"}
        onClose={() => (setLogging(false), setEditing(null))}
      >
        <ActivityForm
          initial={
            editing
              ? {
                  type: editing.type === "stage_change" ? "note" : editing.type,
                  description: editing.description,
                  occurred_at: editing.occurred_at,
                  follow_up_date: editing.follow_up_date,
                  done: editing.done,
                }
              : undefined
          }
          onCancel={() => (setLogging(false), setEditing(null))}
          onSubmit={async (values) => {
            if (editing) {
              await update.mutateAsync({ id: editing.id, ...values });
              toast.success("Changes saved");
            } else {
              await create.mutateAsync({ ...values, ...logOn });
              toast.success("Activity logged");
            }
            setLogging(false);
            setEditing(null);
          }}
        />
      </SidePanel>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this activity?"
        lines={
          deleting
            ? [
                `"${deleting.description.slice(0, 120)}" will be removed from every timeline it shows on.`,
              ]
            : []
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target)
            remove.mutate(target.id, {
              onSuccess: () => toast.success("Activity deleted"),
              onError: (e) =>
                toast.error(`Couldn't delete the activity: ${e.message}`),
            });
        }}
      />
    </section>
  );
}
