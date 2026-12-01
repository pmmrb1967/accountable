import * as Dialog from "@radix-ui/react-dialog";

interface Props {
  open: boolean;
  title: string;
  /** What will happen to linked records. null while the counts load. */
  lines: string[] | null;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before deleting and says what happens to linked records (R17). */
export function ConfirmDialog({
  open,
  title,
  lines,
  confirmLabel = "Delete",
  busy,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="confirm" role="alertdialog">
          <Dialog.Title className="confirm-title">{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="confirm-body">
              {lines === null ? (
                <p className="muted">Checking linked records…</p>
              ) : (
                lines.map((l) => <p key={l}>{l}</p>)
              )}
              <p className="muted">This can't be undone.</p>
            </div>
          </Dialog.Description>
          <div className="confirm-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={onConfirm}
              disabled={lines === null || busy}
            >
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
