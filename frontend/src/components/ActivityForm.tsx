import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Mail, Phone } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { UserActivityType } from "../api/types";
import { localDateTimeInput } from "../lib/dates";
import { Field, FormActions, FormError, optionalDate } from "./forms/Field";

const TYPES: { key: UserActivityType; label: string; icon: typeof Phone }[] = [
  { key: "note", label: "Note", icon: FileText },
  { key: "call", label: "Call", icon: Phone },
  { key: "email", label: "Email", icon: Mail },
];

const schema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z.string().trim().min(1, "Say what happened").max(5000),
  occurred_at: z.string().min(1, "Say when it happened"),
  follow_up_date: optionalDate,
  done: z.boolean(),
});

export type ActivityValues = z.output<typeof schema>;

interface Props {
  initial?: Partial<ActivityValues>;
  onSubmit: (values: ActivityValues) => Promise<unknown> | void;
  onCancel: () => void;
}

function defaultValues(initial: Props["initial"]): z.input<typeof schema> {
  return {
    type: initial?.type ?? "note",
    description: initial?.description ?? "",
    occurred_at: initial?.occurred_at?.slice(0, 16) ?? localDateTimeInput(),
    follow_up_date: initial?.follow_up_date ?? "",
    done: initial?.done ?? false,
  };
}

/** Log or edit a note, call or email, with an optional follow-up date (R25). */
export function ActivityForm({ initial, onSubmit, onCancel }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const editing = initial !== undefined;
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, ActivityValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(initial),
  });
  const hasFollowUp = Boolean(watch("follow_up_date"));
  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit(values);
    } catch (e) {
      setServerError((e as Error).message);
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <FormError message={serverError} />
      <div className="field">
        <span className="label" id="activity-type">
          Type
        </span>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <div
              className="type-picker"
              role="group"
              aria-labelledby="activity-type"
            >
              {TYPES.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={field.value === key}
                  onClick={() => field.onChange(key)}
                >
                  <Icon size={15} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          )}
        />
      </div>
      <Field
        id="activity-description"
        label="What happened"
        required
        error={errors.description?.message}
      >
        <textarea
          id="activity-description"
          data-autofocus
          {...register("description")}
        />
      </Field>
      <div className="field-row">
        <Field
          id="activity-when"
          label="When"
          error={errors.occurred_at?.message}
        >
          <input
            id="activity-when"
            type="datetime-local"
            {...register("occurred_at")}
          />
        </Field>
        <Field id="activity-follow-up" label="Follow-up date">
          <input
            id="activity-follow-up"
            type="date"
            {...register("follow_up_date")}
          />
        </Field>
      </div>
      {editing && hasFollowUp && (
        <label className="check-row">
          <input type="checkbox" {...register("done")} /> Follow-up done
        </label>
      )}
      <FormActions
        submitLabel={editing ? "Save changes" : "Log activity"}
        busy={isSubmitting}
        onCancel={onCancel}
      />
    </form>
  );
}
