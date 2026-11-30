import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { ChevronsUpDown } from "lucide-react";
import { useId, useState } from "react";

export interface Option {
  value: number;
  label: string;
  hint?: string | null;
}

interface Props {
  id?: string;
  value: number | null;
  options: Option[];
  onChange: (value: number | null) => void;
  placeholder: string;
  noneLabel: string;
}

/** A searchable select for linking records, such as a contact's organization. */
export function Combobox({
  id,
  value,
  options,
  onChange,
  placeholder,
  noneLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const selected = options.find((o) => o.value === value);
  const choose = (v: number | null) => {
    onChange(v);
    setOpen(false);
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          className="combo-trigger"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
        >
          {selected ? (
            selected.label
          ) : (
            <span className="placeholder">{noneLabel}</span>
          )}
          <ChevronsUpDown size={16} aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          id={popoverId}
          className="combo-pop"
          align="start"
          sideOffset={4}
        >
          <Command label={placeholder}>
            <Command.Input placeholder={placeholder} />
            <Command.List>
              <Command.Empty>No matches</Command.Empty>
              <Command.Item
                value={`__none ${noneLabel}`}
                onSelect={() => choose(null)}
              >
                {noneLabel}
              </Command.Item>
              {options.map((o) => (
                <Command.Item
                  key={o.value}
                  value={`${o.label} ${o.hint ?? ""} #${o.value}`}
                  onSelect={() => choose(o.value)}
                >
                  {o.label}
                  {o.hint && <span className="muted"> · {o.hint}</span>}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
