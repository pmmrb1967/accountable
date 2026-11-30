import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { OrganizationInput } from "../../api/types";
import {
  Field,
  FormActions,
  FormError,
  optionalText,
  requiredName,
} from "./Field";

const schema = z.object({
  name: requiredName,
  website: optionalText,
  industry: optionalText,
  notes: optionalText,
});

interface Props {
  initial?: OrganizationInput;
  onSubmit: (values: OrganizationInput) => Promise<unknown> | void;
  onCancel: () => void;
}

export function OrganizationForm({ initial, onSubmit, onCancel }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      website: initial?.website ?? "",
      industry: initial?.industry ?? "",
      notes: initial?.notes ?? "",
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
      <Field id="org-name" label="Name" required error={errors.name?.message}>
        <input id="org-name" data-autofocus {...register("name")} />
      </Field>
      <Field id="org-website" label="Website">
        <input
          id="org-website"
          placeholder="https://"
          {...register("website")}
        />
      </Field>
      <Field id="org-industry" label="Industry">
        <input
          id="org-industry"
          placeholder="Retail, Healthcare, Software…"
          {...register("industry")}
        />
      </Field>
      <Field id="org-notes" label="Notes">
        <textarea id="org-notes" {...register("notes")} />
      </Field>
      <FormActions
        submitLabel={initial ? "Save changes" : "Add organization"}
        busy={isSubmitting}
        onCancel={onCancel}
      />
    </form>
  );
}
