import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Start on the field the form marks with `data-autofocus`, rather than the Close button. */
function focusMarkedField(event: Event) {
  const panel = event.currentTarget as HTMLElement;
  const field = panel.querySelector<HTMLElement>("[data-autofocus]");
  if (!field) return;
  event.preventDefault();
  field.focus();
}

/** A panel that slides in from the right, holding add and edit forms (R15). */
export function SidePanel({ open, title, onClose, children }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="side-panel"
          aria-describedby={undefined}
          onOpenAutoFocus={focusMarkedField}
        >
          <div className="side-panel-head">
            <Dialog.Title className="side-panel-title">{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close">
              <X size={18} aria-hidden />
            </Dialog.Close>
          </div>
          <div className="side-panel-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
