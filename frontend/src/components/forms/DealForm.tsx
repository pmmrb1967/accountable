import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { DealInput, Stage } from "../../api/types";
import { STAGES, stageInfo } from "../../lib/stages";
import { Combobox, type Option } from "../Combobox";
import { Field, FormActions, FormError, optionalDate, requiredName } from "./Field";

const VALUE_MESSAGE = "Enter a value in US dollars";
const PROBABILITY_MESSAGE = "Enter a probability from 0 to 100";

const schema = z.object({
  name: requiredName,
  value: z.number({ error: VALUE_MESSAGE }).min(0, VALUE_MESSAGE).int("Use whole US dollars"),
  organization_id: z.number().nullable(),
  contact_id: z.number().nullable(),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  probability: z.number({ error: PROBABILITY_MESSAGE }).int(PROBABILITY_MESSAGE).min(0, PROBABILITY_MESSAGE).max(100, PROBABILITY_MESSAGE),
  close_date: optionalDate,
});

export type DealFormValues = Omit<DealInput, "probability" | "close_date"> & {
  /** null unless typed by hand in this edit, so the server applies the stage rules (R33, concern 7). */
  probability: number | null;
  /** Left out when editing and the user didn't change it, so moving to Won or Lost
   * sets today (R34) while a date the user set is kept. */
  close_date?: string | null;
};

interface Props {
  initial?: Pick<DealInput, "name" | "value" | "organization_id" | "contact_id" | "stage" | "close_date"> & {
    probability: number;
  };
  defaultStage?: Stage;
  organizations: Option[];
  contacts: Option[];
  onSubmit: (values: DealFormValues) => Promise<unknown> | void;
  onCancel: () => void;
}

export function DealForm({ initial, defaultStage = "new", organizations, contacts, onSubmit, onCancel }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const probabilityTyped = useRef(false);
  // Set by any edit to the close date, even one that ends on the date it started with.
  const closeDateTyped = useRef(false);
  const stage = initial?.stage ?? defaultStage;
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      // Empty until typed; an empty number input reads as NaN and fails validation.
      value: initial?.value ?? (undefined as unknown as number),
      organization_id: initial?.organization_id ?? null,
      contact_id: initial?.contact_id ?? null,
      stage,
      probability: initial?.probability ?? stageInfo(stage).probability,
      close_date: initial?.close_date ?? "",
    },
  });
  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const { close_date, ...rest } = values;
      const sendCloseDate = !initial || closeDateTyped.current;
      await onSubmit({
        ...rest,
        ...(sendCloseDate ? { close_date } : {}),
        probability: probabilityTyped.current ? values.probability : null,
      });
    } catch (e) {
      setServerError((e as Error).message);
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <FormError message={serverError} />
      <Field id="deal-name" label="Name" required error={errors.name?.message}>
        <input id="deal-name" autoFocus {...register("name")} />
      </Field>
      <Field id="deal-value" label="Value (USD)" required error={errors.value?.message}>
        <input id="deal-value" type="number" min={0} step={1} inputMode="numeric" {...register("value", { valueAsNumber: true })} />
      </Field>
      <div className="field-row">
        <Field id="deal-stage" label="Stage">
          <select
            id="deal-stage"
            {...register("stage", {
              onChange: (e) => {
                if (!probabilityTyped.current) {
                  setValue("probability", stageInfo(e.target.value as Stage).probability);
                }
              },
            })}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="deal-probability" label="Probability (%)" error={errors.probability?.message}>
          <input
            id="deal-probability"
            type="number"
            min={0}
            max={100}
            step={1}
            {...register("probability", {
              valueAsNumber: true,
              onChange: () => {
                probabilityTyped.current = true;
              },
            })}
          />
        </Field>
      </div>
      <Field
        id="deal-close"
        label="Close date"
        hint="Expected close date while open; set to the day it's won or lost."
      >
        <input
          id="deal-close"
          type="date"
          {...register("close_date", {
            onChange: () => {
              closeDateTyped.current = true;
            },
          })}
        />
      </Field>
      <Field id="deal-org" label="Organization">
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <Combobox
              id="deal-org"
              value={field.value}
              onChange={field.onChange}
              options={organizations}
              placeholder="Search organizations"
              noneLabel="No organization"
            />
          )}
        />
      </Field>
      <Field id="deal-contact" label="Main contact">
        <Controller
          control={control}
          name="contact_id"
          render={({ field }) => (
            <Combobox
              id="deal-contact"
              value={field.value}
              onChange={field.onChange}
              options={contacts}
              placeholder="Search contacts"
              noneLabel="No main contact"
            />
          )}
        />
      </Field>
      <FormActions submitLabel={initial ? "Save changes" : "Add deal"} busy={isSubmitting} onCancel={onCancel} />
    </form>
  );
}
