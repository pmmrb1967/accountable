import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { ContactInput } from "../../api/types";
import { STATUSES } from "../../lib/stages";
import { Combobox, type Option } from "../Combobox";
import {
  Field,
  FormActions,
  FormError,
  optionalText,
  requiredName,
} from "./Field";

const schema = z.object({
  name: requiredName,
  email: optionalText,
  phone: optionalText,
  job_title: optionalText,
  organization_id: z.number().nullable(),
  status: z.enum(["lead", "qualified", "customer"]),
});

interface Props {
  initial?: ContactInput;
  organizations: Option[];
  onSubmit: (values: ContactInput) => Promise<unknown> | void;
  onCancel: () => void;
}

export function ContactForm({
  initial,
  organizations,
  onSubmit,
  onCancel,
}: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      email: initial?.email ?? "",
      phone: initial?.phone ?? "",
      job_title: initial?.job_title ?? "",
      organization_id: initial?.organization_id ?? null,
      status: initial?.status ?? "lead",
    },
  });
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
      <Field
        id="contact-name"
        label="Name"
        required
        error={errors.name?.message}
      >
        <input id="contact-name" data-autofocus {...register("name")} />
      </Field>
      <div className="field-row">
        <Field id="contact-status" label="Status">
          <select id="contact-status" {...register("status")}>
            {STATUSES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="contact-title" label="Job title">
          <input id="contact-title" {...register("job_title")} />
        </Field>
      </div>
      <Field id="contact-org" label="Organization">
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <Combobox
              id="contact-org"
              value={field.value}
              onChange={field.onChange}
              options={organizations}
              placeholder="Search organizations"
              noneLabel="No organization"
            />
          )}
        />
      </Field>
      <Field id="contact-email" label="Email">
        <input id="contact-email" type="email" {...register("email")} />
      </Field>
      <Field id="contact-phone" label="Phone">
        <input id="contact-phone" type="tel" {...register("phone")} />
      </Field>
      <FormActions
        submitLabel={initial ? "Save changes" : "Add contact"}
        busy={isSubmitting}
        onCancel={onCancel}
      />
    </form>
  );
}
