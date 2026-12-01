import { toast } from "sonner";
import {
  useDeleteContact,
  useDeleteDeal,
  useDeleteImpact,
  useDeleteOrganization,
} from "../api/hooks";
import {
  contactImpactText,
  dealImpactText,
  organizationImpactText,
} from "../lib/impact";
import { ConfirmDialog } from "./ConfirmDialog";

export interface Target {
  id: number;
  name: string;
}

interface Props {
  target: Target | null;
  onClose: () => void;
  onDeleted?: () => void;
}

/** Close the dialog (and leave the record's page) before deleting, so nothing on screen
 * asks for the deleted record again. */
function useConfirm(
  target: Target | null,
  remove: (id: number) => Promise<unknown>,
  props: Props,
) {
  return async () => {
    if (!target) return;
    props.onClose();
    props.onDeleted?.();
    try {
      await remove(target.id);
      toast.success(`Deleted ${target.name}`);
    } catch (e) {
      toast.error(`Couldn't delete ${target.name}: ${(e as Error).message}`);
    }
  };
}

export function DeleteOrganization({ target, onClose, onDeleted }: Props) {
  const impact = useDeleteImpact("organizations", target?.id ?? null);
  const remove = useDeleteOrganization();
  const confirm = useConfirm(target, remove.mutateAsync, {
    target,
    onClose,
    onDeleted,
  });
  return (
    <ConfirmDialog
      open={target !== null}
      title={`Delete ${target?.name}?`}
      lines={impact.data ? organizationImpactText(impact.data) : null}
      busy={remove.isPending}
      onCancel={onClose}
      onConfirm={confirm}
    />
  );
}

export function DeleteContact({ target, onClose, onDeleted }: Props) {
  const impact = useDeleteImpact("contacts", target?.id ?? null);
  const remove = useDeleteContact();
  const confirm = useConfirm(target, remove.mutateAsync, {
    target,
    onClose,
    onDeleted,
  });
  return (
    <ConfirmDialog
      open={target !== null}
      title={`Delete ${target?.name}?`}
      lines={impact.data ? contactImpactText(impact.data) : null}
      busy={remove.isPending}
      onCancel={onClose}
      onConfirm={confirm}
    />
  );
}

export function DeleteDeal({ target, onClose, onDeleted }: Props) {
  const impact = useDeleteImpact("deals", target?.id ?? null);
  const remove = useDeleteDeal();
  const confirm = useConfirm(target, remove.mutateAsync, {
    target,
    onClose,
    onDeleted,
  });
  return (
    <ConfirmDialog
      open={target !== null}
      title={`Delete ${target?.name}?`}
      lines={impact.data ? dealImpactText(impact.data) : null}
      busy={remove.isPending}
      onCancel={onClose}
      onConfirm={confirm}
    />
  );
}
