import type { ReactNode } from "react";
import { z } from "zod";

interface Props {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}

/** A labelled form field with its error message (R15). */
export function Field({ id, label, required, error, hint, children }: Props) {
  return (
    <div className="field" data-invalid={error ? "true" : undefined}>
      <label htmlFor={id} className={required ? "required" : undefined}>
        {label}
      </label>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function FormActions({
  submitLabel,
  busy,
  onCancel,
}: {
  submitLabel: string;
  busy?: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="form-actions">
      <button type="button" className="btn btn-secondary" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {submitLabel}
      </button>
    </div>
  );
}

/** Required text: trimmed, not empty. */
export const requiredName = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(200, "Keep it under 200 characters");

/** Optional text: trimmed, empty becomes null. */
export const optionalText = z
  .string()
  .trim()
  .max(5000)
  .transform((v) => (v === "" ? null : v));

/** Optional date from a date input: empty becomes null. */
export const optionalDate = z.string().transform((v) => (v === "" ? null : v));

/** Message for an error the server sent back while saving. */
export function FormError({ message }: { message: string | null }) {
  return message ? (
    <p className="form-error" role="alert">
      {message}
    </p>
  ) : null;
}
