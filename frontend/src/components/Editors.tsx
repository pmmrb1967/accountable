import { toast } from "sonner";
import {
  useContacts,
  useCreateContact,
  useCreateDeal,
  useCreateOrganization,
  useOrganizations,
  useUpdateContact,
  useUpdateDeal,
  useUpdateOrganization,
} from "../api/hooks";
import type {
  Contact,
  ContactInput,
  Deal,
  Organization,
  Stage,
} from "../api/types";
import type { Option } from "./Combobox";
import { ContactForm } from "./forms/ContactForm";
import { DealForm, type DealFormValues } from "./forms/DealForm";
import { OrganizationForm } from "./forms/OrganizationForm";
import { SidePanel } from "./SidePanel";

function useOrganizationOptions(): Option[] {
  const { data = [] } = useOrganizations();
  return data.map((o) => ({ value: o.id, label: o.name, hint: o.industry }));
}

function useContactOptions(): Option[] {
  const { data = [] } = useContacts();
  return data.map((c) => ({
    value: c.id,
    label: c.name,
    hint: c.organization_name,
  }));
}

interface EditorProps<T> {
  open: boolean;
  /** The record to edit; leave out to add a new one. */
  record?: T | null;
  onClose: () => void;
  onSaved?: (saved: T) => void;
}

export function OrganizationEditor({
  open,
  record,
  onClose,
  onSaved,
}: EditorProps<Organization>) {
  const create = useCreateOrganization();
  const update = useUpdateOrganization();
  return (
    <SidePanel
      open={open}
      title={record ? `Edit ${record.name}` : "Add organization"}
      onClose={onClose}
    >
      <OrganizationForm
        initial={record ?? undefined}
        onCancel={onClose}
        onSubmit={async (values) => {
          const saved = record
            ? await update.mutateAsync({ id: record.id, ...values })
            : await create.mutateAsync(values);
          toast.success(record ? "Changes saved" : `Added ${saved.name}`);
          onSaved?.(saved);
          onClose();
        }}
      />
    </SidePanel>
  );
}

export function ContactEditor({
  open,
  record,
  onClose,
  onSaved,
  defaults,
}: EditorProps<Contact> & { defaults?: Partial<ContactInput> }) {
  const organizations = useOrganizationOptions();
  const create = useCreateContact();
  const update = useUpdateContact();
  const initial =
    record ?? (defaults ? ({ ...defaults } as ContactInput) : undefined);
  return (
    <SidePanel
      open={open}
      title={record ? `Edit ${record.name}` : "Add contact"}
      onClose={onClose}
    >
      <ContactForm
        initial={record ? initial : undefined}
        organizations={organizations}
        onCancel={onClose}
        onSubmit={async (values) => {
          const saved = record
            ? await update.mutateAsync({ id: record.id, ...values })
            : await create.mutateAsync(values);
          toast.success(record ? "Changes saved" : `Added ${saved.name}`);
          onSaved?.(saved);
          onClose();
        }}
      />
    </SidePanel>
  );
}

/** The probability is only sent when typed by hand (R33, concern 7). */
function dealBody(values: DealFormValues) {
  const { probability, ...rest } = values;
  return probability === null ? rest : { ...rest, probability };
}

export function DealEditor({
  open,
  record,
  onClose,
  onSaved,
  defaultStage,
}: EditorProps<Deal> & { defaultStage?: Stage }) {
  const organizations = useOrganizationOptions();
  const contacts = useContactOptions();
  const create = useCreateDeal();
  const update = useUpdateDeal();
  return (
    <SidePanel
      open={open}
      title={record ? `Edit ${record.name}` : "Add deal"}
      onClose={onClose}
    >
      <DealForm
        initial={record ?? undefined}
        defaultStage={defaultStage}
        organizations={organizations}
        contacts={contacts}
        onCancel={onClose}
        onSubmit={async (values) => {
          const body = dealBody(values);
          const saved = record
            ? await update.mutateAsync({ id: record.id, ...body })
            : await create.mutateAsync(body);
          toast.success(record ? "Changes saved" : `Added ${saved.name}`);
          onSaved?.(saved);
          onClose();
        }}
      />
    </SidePanel>
  );
}
